import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { desc, eq, inArray, sql } from 'drizzle-orm';
import {
  inventory,
  inventoryTxns,
  locations,
  skus,
  stocktakeOrderItems,
  stocktakeOrders,
  warehouses,
  type WmsDb,
} from '@wms/db';
import {
  addQty,
  cmpQty,
  formatQty,
  generateOrderNo,
  subQty,
  type CreateStocktakeOrderDto,
} from '@wms/shared';
import { DB_INSTANCE } from '../../database/database.module';
import { toPageResult, type Pagination } from '../../common/pagination';

@Injectable()
export class StocktakeService {
  constructor(@Inject(DB_INSTANCE) private readonly db: WmsDb) {}

  async listOrders(p: Pagination) {
    const [{ total }] = await this.db
      .select({ total: sql<number>`COUNT(*)` })
      .from(stocktakeOrders);

    const orders = await this.db
      .select({
        id: stocktakeOrders.id,
        orderNo: stocktakeOrders.orderNo,
        warehouseId: stocktakeOrders.warehouseId,
        warehouseName: warehouses.name,
        status: stocktakeOrders.status,
        remark: stocktakeOrders.remark,
        completedAt: stocktakeOrders.completedAt,
        createdAt: stocktakeOrders.createdAt,
      })
      .from(stocktakeOrders)
      .innerJoin(warehouses, eq(stocktakeOrders.warehouseId, warehouses.id))
      .orderBy(desc(stocktakeOrders.id))
      .limit(p.pageSize)
      .offset(p.offset);

    if (orders.length === 0) {
      return toPageResult([], Number(total), p);
    }

    const items = await this.db
      .select({
        id: stocktakeOrderItems.id,
        orderId: stocktakeOrderItems.orderId,
        inventoryId: stocktakeOrderItems.inventoryId,
        locationCode: locations.code,
        skuCode: skus.skuCode,
        skuName: skus.name,
        unit: skus.unit,
        systemQty: stocktakeOrderItems.systemQty,
        countedQty: stocktakeOrderItems.countedQty,
        diffQty: stocktakeOrderItems.diffQty,
      })
      .from(stocktakeOrderItems)
      .innerJoin(inventory, eq(stocktakeOrderItems.inventoryId, inventory.id))
      .innerJoin(locations, eq(inventory.locationId, locations.id))
      .innerJoin(skus, eq(inventory.skuId, skus.id))
      .where(
        inArray(
          stocktakeOrderItems.orderId,
          orders.map((order) => order.id),
        ),
      );

    const map = new Map<number, typeof items>();
    for (const item of items) {
      const list = map.get(item.orderId) ?? [];
      list.push(item);
      map.set(item.orderId, list);
    }

    return toPageResult(
      orders.map((o) => ({ ...o, items: map.get(o.id) ?? [] })),
      Number(total),
      p,
    );
  }

  async createOrder(dto: CreateStocktakeOrderDto) {
    const orderNo = generateOrderNo('ST');
    return this.db.transaction(async (tx) => {
      const [res] = await tx.insert(stocktakeOrders).values({
        orderNo,
        warehouseId: dto.warehouseId,
        status: 'DRAFT',
        remark: dto.remark ?? '',
        createdAt: new Date(),
      });
      const orderId = Number(res.insertId);

      for (const item of dto.items) {
        const [inv] = await tx
          .select()
          .from(inventory)
          .where(eq(inventory.id, item.inventoryId));
        if (!inv || inv.warehouseId !== dto.warehouseId) {
          throw new BadRequestException(`库存 #${item.inventoryId} 不存在或不属于该仓库`);
        }

        const countedQty = formatQty(item.countedQty);
        const diffQty = subQty(countedQty, inv.onHandQty);

        await tx.insert(stocktakeOrderItems).values({
          orderId,
          inventoryId: item.inventoryId,
          systemQty: inv.onHandQty,
          countedQty,
          diffQty,
        });
      }

      return { id: orderId, orderNo };
    });
  }

  async completeOrder(id: number) {
    return this.db.transaction(async (tx) => {
      const [orderRows] = await tx.execute(
        sql`SELECT * FROM stocktake_orders WHERE id = ${id} FOR UPDATE`,
      );
      const orderRaw = (orderRows as unknown as Record<string, unknown>[])[0];
      if (!orderRaw) throw new NotFoundException('盘点单不存在');

      const status = String(orderRaw.status);
      const orderNo = String(orderRaw.order_no);
      const warehouseId = Number(orderRaw.warehouse_id);

      if (status === 'COMPLETED') {
        return { id, orderNo, status: 'COMPLETED', duplicated: true };
      }
      if (status !== 'DRAFT') {
        throw new BadRequestException('当前状态不可过账');
      }

      const items = await tx
        .select()
        .from(stocktakeOrderItems)
        .where(eq(stocktakeOrderItems.orderId, id));

      const sorted = [...items].sort((a, b) => a.inventoryId - b.inventoryId);
      for (const item of sorted) {
        const [invRows] = await tx.execute(
          sql`SELECT * FROM inventory WHERE id = ${item.inventoryId} FOR UPDATE`,
        );
        const invRaw = (invRows as unknown as Record<string, unknown>[])[0];
        if (!invRaw) continue;

        const onHandQty = String(invRaw.on_hand_qty);
        const lockedQty = String(invRaw.locked_qty);
        const diff = subQty(item.countedQty, onHandQty);

        if (cmpQty(item.countedQty, lockedQty) < 0) {
          throw new BadRequestException(
            `库存 #${item.inventoryId} 实盘数量 (${item.countedQty}) 小于已锁定数量 (${lockedQty})，请先释放出库锁库`,
          );
        }

        if (cmpQty(diff, '0') === 0) continue;

        const newOnHand = addQty(onHandQty, diff);
        const newAvailable = subQty(newOnHand, lockedQty);

        await tx
          .update(inventory)
          .set({
            onHandQty: newOnHand,
            availableQty: newAvailable,
            version: Number(invRaw.version) + 1,
            updatedAt: new Date(),
          })
          .where(eq(inventory.id, item.inventoryId));

        await tx.insert(inventoryTxns).values({
          inventoryId: item.inventoryId,
          warehouseId,
          locationId: Number(invRaw.location_id),
          skuId: Number(invRaw.sku_id),
          batchNo: String(invRaw.batch_no ?? ''),
          bizType: 'ADJUST',
          bizNo: orderNo,
          deltaOnHand: diff,
          deltaLocked: '0.0000',
          afterOnHand: newOnHand,
          afterLocked: lockedQty,
          afterAvailable: newAvailable,
          idempotencyKey: `STOCKTAKE:${orderNo}:${item.id}`,
          remark: `盘点单 ${orderNo} 过账调整`,
          createdAt: new Date(),
        });
      }

      const now = new Date();
      await tx
        .update(stocktakeOrders)
        .set({ status: 'COMPLETED', completedAt: now })
        .where(eq(stocktakeOrders.id, id));

      return { id, orderNo, status: 'COMPLETED' };
    });
  }
}
