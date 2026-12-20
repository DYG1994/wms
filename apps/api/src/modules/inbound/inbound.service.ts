import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import {
  inboundOrderItems,
  inboundOrders,
  inventory,
  inventoryTxns,
  locations,
  skus,
  warehouses,
  type WmsDb,
} from '@wms/db';
import {
  addQty,
  formatQty,
  generateOrderNo,
  type ConfirmInboundDto,
  type CreateInboundOrderDto,
} from '@wms/shared';
import { DB_INSTANCE } from '../../database/database.module';
import { toPageResult, type Pagination } from '../../common/pagination';

@Injectable()
export class InboundService {
  constructor(@Inject(DB_INSTANCE) private readonly db: WmsDb) {}

  async listOrders(p: Pagination) {
    const [{ total }] = await this.db
      .select({ total: sql<number>`COUNT(*)` })
      .from(inboundOrders);

    const orders = await this.db
      .select({
        id: inboundOrders.id,
        orderNo: inboundOrders.orderNo,
        warehouseId: inboundOrders.warehouseId,
        warehouseName: warehouses.name,
        type: inboundOrders.type,
        status: inboundOrders.status,
        supplierName: inboundOrders.supplierName,
        remark: inboundOrders.remark,
        confirmedAt: inboundOrders.confirmedAt,
        createdAt: inboundOrders.createdAt,
      })
      .from(inboundOrders)
      .innerJoin(warehouses, eq(inboundOrders.warehouseId, warehouses.id))
      .orderBy(desc(inboundOrders.id))
      .limit(p.pageSize)
      .offset(p.offset);

    if (orders.length === 0) {
      return toPageResult([], Number(total), p);
    }

    const items = await this.db
      .select({
        id: inboundOrderItems.id,
        orderId: inboundOrderItems.orderId,
        skuId: inboundOrderItems.skuId,
        skuCode: skus.skuCode,
        skuName: skus.name,
        unit: skus.unit,
        locationId: inboundOrderItems.locationId,
        locationCode: locations.code,
        batchNo: inboundOrderItems.batchNo,
        expiryDate: inboundOrderItems.expiryDate,
        qualityStatus: inboundOrderItems.qualityStatus,
        plannedQty: inboundOrderItems.plannedQty,
        receivedQty: inboundOrderItems.receivedQty,
      })
      .from(inboundOrderItems)
      .innerJoin(skus, eq(inboundOrderItems.skuId, skus.id))
      .innerJoin(locations, eq(inboundOrderItems.locationId, locations.id))
      .where(
        inArray(
          inboundOrderItems.orderId,
          orders.map((order) => order.id),
        ),
      );

    const itemMap = new Map<number, typeof items>();
    for (const item of items) {
      const list = itemMap.get(item.orderId) ?? [];
      list.push(item);
      itemMap.set(item.orderId, list);
    }

    return toPageResult(
      orders.map((order) => ({
        ...order,
        items: itemMap.get(order.id) ?? [],
      })),
      Number(total),
      p,
    );
  }

  async getOrder(id: number) {
    const [order] = await this.db
      .select({
        id: inboundOrders.id,
        orderNo: inboundOrders.orderNo,
        warehouseId: inboundOrders.warehouseId,
        warehouseName: warehouses.name,
        type: inboundOrders.type,
        status: inboundOrders.status,
        supplierName: inboundOrders.supplierName,
        remark: inboundOrders.remark,
        confirmedAt: inboundOrders.confirmedAt,
        createdAt: inboundOrders.createdAt,
      })
      .from(inboundOrders)
      .innerJoin(warehouses, eq(inboundOrders.warehouseId, warehouses.id))
      .where(eq(inboundOrders.id, id));

    if (!order) throw new NotFoundException('入库单不存在');

    const items = await this.db
      .select({
        id: inboundOrderItems.id,
        orderId: inboundOrderItems.orderId,
        skuId: inboundOrderItems.skuId,
        skuCode: skus.skuCode,
        skuName: skus.name,
        unit: skus.unit,
        locationId: inboundOrderItems.locationId,
        locationCode: locations.code,
        batchNo: inboundOrderItems.batchNo,
        expiryDate: inboundOrderItems.expiryDate,
        qualityStatus: inboundOrderItems.qualityStatus,
        plannedQty: inboundOrderItems.plannedQty,
        receivedQty: inboundOrderItems.receivedQty,
      })
      .from(inboundOrderItems)
      .innerJoin(skus, eq(inboundOrderItems.skuId, skus.id))
      .innerJoin(locations, eq(inboundOrderItems.locationId, locations.id))
      .where(eq(inboundOrderItems.orderId, id));

    return { ...order, items };
  }

  async createOrder(dto: CreateInboundOrderDto) {
    const orderNo = generateOrderNo('IN');
    return this.db.transaction(async (tx) => {
      const [wh] = await tx
        .select()
        .from(warehouses)
        .where(eq(warehouses.id, dto.warehouseId));
      if (!wh) throw new BadRequestException('仓库不存在');

      const [res] = await tx.insert(inboundOrders).values({
        orderNo,
        warehouseId: dto.warehouseId,
        type: dto.type,
        status: 'DRAFT',
        supplierName: dto.supplierName ?? '',
        remark: dto.remark ?? '',
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      const orderId = Number(res.insertId);

      for (const item of dto.items) {
        const [loc] = await tx
          .select()
          .from(locations)
          .where(eq(locations.id, item.locationId));
        if (!loc || loc.warehouseId !== dto.warehouseId) {
          throw new BadRequestException(`库位 #${item.locationId} 不存在或不属于该仓库`);
        }

        await tx.insert(inboundOrderItems).values({
          orderId,
          skuId: item.skuId,
          locationId: item.locationId,
          batchNo: item.batchNo ?? '',
          expiryDate: item.expiryDate || null,
          qualityStatus: item.qualityStatus ?? 'GOOD',
          plannedQty: formatQty(item.plannedQty),
          receivedQty: '0.0000',
        });
      }

      return { id: orderId, orderNo };
    });
  }

  async confirmOrder(id: number, dto: ConfirmInboundDto = {}) {
    return this.db.transaction(async (tx) => {
      const [orderRows] = await tx.execute(
        sql`SELECT * FROM inbound_orders WHERE id = ${id} FOR UPDATE`,
      );
      const orderRaw = (orderRows as unknown as Record<string, unknown>[])[0];
      if (!orderRaw) throw new NotFoundException('入库单不存在');

      const orderStatus = String(orderRaw.status);
      const orderNo = String(orderRaw.order_no);
      const warehouseId = Number(orderRaw.warehouse_id);

      if (orderStatus === 'COMPLETED') {
        return { id, orderNo, status: 'COMPLETED', duplicated: true };
      }
      if (orderStatus === 'CANCELLED') {
        throw new BadRequestException('已取消的入库单不能确认');
      }

      const items = await tx
        .select()
        .from(inboundOrderItems)
        .where(eq(inboundOrderItems.orderId, id));

      const overrideMap = new Map(
        (dto.items ?? []).map((x) => [x.itemId, x]),
      );

      for (const item of items) {
        const override = overrideMap.get(item.id);
        const receiveQty = formatQty(override?.receivedQty ?? item.plannedQty);
        const targetLocationId = override?.locationId ?? item.locationId;
        const idempKey = dto.idempotencyKey
          ? `${dto.idempotencyKey}:${item.id}`
          : `INBOUND:${orderNo}:${item.id}`;

        // Idempotency check
        const [dup] = await tx
          .select()
          .from(inventoryTxns)
          .where(eq(inventoryTxns.idempotencyKey, idempKey));
        if (dup) continue;

        const [existingInv] = await tx
          .select()
          .from(inventory)
          .where(
            and(
              eq(inventory.warehouseId, warehouseId),
              eq(inventory.locationId, targetLocationId),
              eq(inventory.skuId, item.skuId),
              eq(inventory.batchNo, item.batchNo),
              eq(inventory.qualityStatus, item.qualityStatus),
            ),
          );

        let invId: number;
        let afterOnHand: string;
        let afterLocked: string;
        let afterAvailable: string;

        if (existingInv) {
          invId = existingInv.id;
          afterOnHand = addQty(existingInv.onHandQty, receiveQty);
          afterLocked = existingInv.lockedQty;
          afterAvailable = addQty(existingInv.availableQty, receiveQty);
          await tx
            .update(inventory)
            .set({
              onHandQty: afterOnHand,
              availableQty: afterAvailable,
              expiryDate: item.expiryDate ?? existingInv.expiryDate,
              version: existingInv.version + 1,
              updatedAt: new Date(),
            })
            .where(eq(inventory.id, invId));
        } else {
          afterOnHand = receiveQty;
          afterLocked = '0.0000';
          afterAvailable = receiveQty;
          const [ins] = await tx.insert(inventory).values({
            warehouseId,
            locationId: targetLocationId,
            skuId: item.skuId,
            batchNo: item.batchNo,
            expiryDate: item.expiryDate,
            qualityStatus: item.qualityStatus,
            onHandQty: afterOnHand,
            lockedQty: afterLocked,
            availableQty: afterAvailable,
            version: 1,
            createdAt: new Date(),
            updatedAt: new Date(),
          });
          invId = Number(ins.insertId);
        }

        await tx.insert(inventoryTxns).values({
          inventoryId: invId,
          warehouseId,
          locationId: targetLocationId,
          skuId: item.skuId,
          batchNo: item.batchNo,
          bizType: 'INBOUND',
          bizNo: orderNo,
          deltaOnHand: receiveQty,
          deltaLocked: '0.0000',
          afterOnHand,
          afterLocked,
          afterAvailable,
          idempotencyKey: idempKey,
          remark: `入库单 ${orderNo} 确认上架`,
          createdAt: new Date(),
        });

        await tx
          .update(inboundOrderItems)
          .set({ receivedQty: receiveQty, locationId: targetLocationId })
          .where(eq(inboundOrderItems.id, item.id));

        await tx
          .update(locations)
          .set({ status: 'PARTIAL' })
          .where(eq(locations.id, targetLocationId));
      }

      const now = new Date();
      await tx
        .update(inboundOrders)
        .set({ status: 'COMPLETED', confirmedAt: now, updatedAt: now })
        .where(eq(inboundOrders.id, id));

      return { id, orderNo, status: 'COMPLETED' };
    });
  }

  async cancelOrder(id: number) {
    const [order] = await this.db.select().from(inboundOrders).where(eq(inboundOrders.id, id));
    if (!order) throw new NotFoundException('入库单不存在');
    if (order.status !== 'DRAFT') {
      throw new BadRequestException('仅草稿状态的入库单可取消');
    }
    await this.db
      .update(inboundOrders)
      .set({ status: 'CANCELLED', updatedAt: new Date() })
      .where(eq(inboundOrders.id, id));
    return { id, orderNo: order.orderNo, status: 'CANCELLED' };
  }
}
