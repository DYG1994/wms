import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { desc, eq, inArray, sql } from 'drizzle-orm';
import {
  inventory,
  inventoryTxns,
  locations,
  outboundOrderItems,
  outboundOrders,
  skus,
  warehouses,
  type WmsDb,
} from '@wms/db';
import {
  addQty,
  cmpQty,
  formatQty,
  generateOrderNo,
  subQty,
  type CreateOutboundOrderDto,
} from '@wms/shared';
import { DB_INSTANCE } from '../../database/database.module';
import { toPageResult, type Pagination } from '../../common/pagination';

@Injectable()
export class OutboundService {
  constructor(@Inject(DB_INSTANCE) private readonly db: WmsDb) {}

  async listOrders(p: Pagination) {
    const [{ total }] = await this.db
      .select({ total: sql<number>`COUNT(*)` })
      .from(outboundOrders);

    const orders = await this.db
      .select({
        id: outboundOrders.id,
        orderNo: outboundOrders.orderNo,
        warehouseId: outboundOrders.warehouseId,
        warehouseName: warehouses.name,
        type: outboundOrders.type,
        status: outboundOrders.status,
        customerName: outboundOrders.customerName,
        remark: outboundOrders.remark,
        allocatedAt: outboundOrders.allocatedAt,
        completedAt: outboundOrders.completedAt,
        createdAt: outboundOrders.createdAt,
      })
      .from(outboundOrders)
      .innerJoin(warehouses, eq(outboundOrders.warehouseId, warehouses.id))
      .orderBy(desc(outboundOrders.id))
      .limit(p.pageSize)
      .offset(p.offset);

    if (orders.length === 0) {
      return toPageResult([], Number(total), p);
    }

    const items = await this.db
      .select({
        id: outboundOrderItems.id,
        orderId: outboundOrderItems.orderId,
        skuId: outboundOrderItems.skuId,
        skuCode: skus.skuCode,
        skuName: skus.name,
        unit: skus.unit,
        locationId: outboundOrderItems.locationId,
        locationCode: locations.code,
        inventoryId: outboundOrderItems.inventoryId,
        batchNo: outboundOrderItems.batchNo,
        qualityStatus: outboundOrderItems.qualityStatus,
        plannedQty: outboundOrderItems.plannedQty,
        allocatedQty: outboundOrderItems.allocatedQty,
        shippedQty: outboundOrderItems.shippedQty,
      })
      .from(outboundOrderItems)
      .innerJoin(skus, eq(outboundOrderItems.skuId, skus.id))
      .leftJoin(locations, eq(outboundOrderItems.locationId, locations.id))
      .where(
        inArray(
          outboundOrderItems.orderId,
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

  async createOrder(dto: CreateOutboundOrderDto) {
    const orderNo = generateOrderNo('OUT');
    return this.db.transaction(async (tx) => {
      const [wh] = await tx
        .select()
        .from(warehouses)
        .where(eq(warehouses.id, dto.warehouseId));
      if (!wh) throw new BadRequestException('仓库不存在');

      const [res] = await tx.insert(outboundOrders).values({
        orderNo,
        warehouseId: dto.warehouseId,
        type: dto.type,
        status: 'DRAFT',
        customerName: dto.customerName ?? '',
        remark: dto.remark ?? '',
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      const orderId = Number(res.insertId);

      for (const item of dto.items) {
        await tx.insert(outboundOrderItems).values({
          orderId,
          skuId: item.skuId,
          locationId: item.locationId ?? null,
          batchNo: item.batchNo ?? '',
          qualityStatus: item.qualityStatus ?? 'GOOD',
          plannedQty: formatQty(item.plannedQty),
          allocatedQty: '0.0000',
          shippedQty: '0.0000',
        });
      }

      return { id: orderId, orderNo };
    });
  }

  async allocateOrder(id: number) {
    return this.db.transaction(async (tx) => {
      const [orderRows] = await tx.execute(
        sql`SELECT * FROM outbound_orders WHERE id = ${id} FOR UPDATE`,
      );
      const orderRaw = (orderRows as unknown as Record<string, unknown>[])[0];
      if (!orderRaw) throw new NotFoundException('出库单不存在');

      const status = String(orderRaw.status);
      const orderNo = String(orderRaw.order_no);
      const warehouseId = Number(orderRaw.warehouse_id);

      if (status !== 'DRAFT') {
        throw new BadRequestException('仅草稿状态的出库单可执行锁库分配');
      }

      const items = await tx
        .select()
        .from(outboundOrderItems)
        .where(eq(outboundOrderItems.orderId, id));

      for (const item of items) {
        const needQty = formatQty(item.plannedQty);

        // FEFO (earliest expiry first, nulls last) then FIFO (id ASC) with FOR UPDATE
        const locationClause = item.locationId
          ? sql`AND location_id = ${item.locationId}`
          : sql``;
        const batchClause = item.batchNo
          ? sql`AND batch_no = ${item.batchNo}`
          : sql``;

        const [candidatesRaw] = await tx.execute(
          sql`SELECT * FROM inventory
              WHERE warehouse_id = ${warehouseId}
                AND sku_id = ${item.skuId}
                AND quality_status = ${item.qualityStatus}
                AND available_qty >= ${needQty}
                ${locationClause}
                ${batchClause}
              ORDER BY (expiry_date IS NULL) ASC, expiry_date ASC, id ASC
              LIMIT 1
              FOR UPDATE`,
        );

        const invRaw = (candidatesRaw as unknown as Record<string, unknown>[])[0];
        if (!invRaw) {
          throw new BadRequestException(
            `SKU #${item.skuId} 可用库存不足（需要 ${needQty}，单条库位需满足数量）`,
          );
        }

        const invId = Number(invRaw.id);
        const onHandQty = String(invRaw.on_hand_qty);
        const lockedQty = String(invRaw.locked_qty);
        const availableQty = String(invRaw.available_qty);
        const version = Number(invRaw.version);
        const locId = Number(invRaw.location_id);
        const batchNo = String(invRaw.batch_no ?? '');

        const newLocked = addQty(lockedQty, needQty);
        const newAvailable = subQty(availableQty, needQty);

        await tx
          .update(inventory)
          .set({
            lockedQty: newLocked,
            availableQty: newAvailable,
            version: version + 1,
            updatedAt: new Date(),
          })
          .where(eq(inventory.id, invId));

        await tx.insert(inventoryTxns).values({
          inventoryId: invId,
          warehouseId,
          locationId: locId,
          skuId: item.skuId,
          batchNo,
          bizType: 'LOCK',
          bizNo: orderNo,
          deltaOnHand: '0.0000',
          deltaLocked: needQty,
          afterOnHand: onHandQty,
          afterLocked: newLocked,
          afterAvailable: newAvailable,
          idempotencyKey: `OUTBOUND_LOCK:${orderNo}:${item.id}`,
          remark: `出库单 ${orderNo} 锁库分配`,
          createdAt: new Date(),
        });

        await tx
          .update(outboundOrderItems)
          .set({
            inventoryId: invId,
            locationId: locId,
            batchNo,
            allocatedQty: needQty,
          })
          .where(eq(outboundOrderItems.id, item.id));
      }

      const now = new Date();
      await tx
        .update(outboundOrders)
        .set({ status: 'ALLOCATED', allocatedAt: now, updatedAt: now })
        .where(eq(outboundOrders.id, id));

      return { id, orderNo, status: 'ALLOCATED' };
    });
  }

  async completeOrder(id: number) {
    return this.db.transaction(async (tx) => {
      const [orderRows] = await tx.execute(
        sql`SELECT * FROM outbound_orders WHERE id = ${id} FOR UPDATE`,
      );
      const orderRaw = (orderRows as unknown as Record<string, unknown>[])[0];
      if (!orderRaw) throw new NotFoundException('出库单不存在');

      const status = String(orderRaw.status);
      const orderNo = String(orderRaw.order_no);
      const warehouseId = Number(orderRaw.warehouse_id);

      if (status === 'COMPLETED') {
        return { id, orderNo, status: 'COMPLETED', duplicated: true };
      }
      if (status !== 'ALLOCATED') {
        throw new BadRequestException('请先执行「锁库分配」再确认出库');
      }

      const items = await tx
        .select()
        .from(outboundOrderItems)
        .where(eq(outboundOrderItems.orderId, id));

      // Lock inventory rows in ascending ID order to avoid deadlocks
      const sortedItems = [...items].sort((a, b) => (a.inventoryId ?? 0) - (b.inventoryId ?? 0));

      for (const item of sortedItems) {
        if (!item.inventoryId) {
          throw new BadRequestException(`明细 #${item.id} 缺少分配库存`);
        }
        const shipQty = formatQty(item.allocatedQty);

        const [invRows] = await tx.execute(
          sql`SELECT * FROM inventory WHERE id = ${item.inventoryId} FOR UPDATE`,
        );
        const invRaw = (invRows as unknown as Record<string, unknown>[])[0];
        if (!invRaw) throw new NotFoundException(`库存 #${item.inventoryId} 不存在`);

        const onHandQty = String(invRaw.on_hand_qty);
        const lockedQty = String(invRaw.locked_qty);
        const availableQty = String(invRaw.available_qty);
        const version = Number(invRaw.version);

        if (cmpQty(lockedQty, shipQty) < 0 || cmpQty(onHandQty, shipQty) < 0) {
          throw new BadRequestException(`库存 #${item.inventoryId} 锁定或实物数量异常`);
        }

        const newOnHand = subQty(onHandQty, shipQty);
        const newLocked = subQty(lockedQty, shipQty);

        await tx
          .update(inventory)
          .set({
            onHandQty: newOnHand,
            lockedQty: newLocked,
            version: version + 1,
            updatedAt: new Date(),
          })
          .where(eq(inventory.id, item.inventoryId));

        await tx.insert(inventoryTxns).values({
          inventoryId: item.inventoryId,
          warehouseId,
          locationId: Number(invRaw.location_id),
          skuId: item.skuId,
          batchNo: String(invRaw.batch_no ?? ''),
          bizType: 'OUTBOUND',
          bizNo: orderNo,
          deltaOnHand: `-${shipQty}`,
          deltaLocked: `-${shipQty}`,
          afterOnHand: newOnHand,
          afterLocked: newLocked,
          afterAvailable: availableQty,
          idempotencyKey: `OUTBOUND_SHIP:${orderNo}:${item.id}`,
          remark: `出库单 ${orderNo} 确认发货扣减`,
          createdAt: new Date(),
        });

        await tx
          .update(outboundOrderItems)
          .set({ shippedQty: shipQty })
          .where(eq(outboundOrderItems.id, item.id));
      }

      const now = new Date();
      await tx
        .update(outboundOrders)
        .set({ status: 'COMPLETED', completedAt: now, updatedAt: now })
        .where(eq(outboundOrders.id, id));

      return { id, orderNo, status: 'COMPLETED' };
    });
  }

  async cancelOrder(id: number) {
    return this.db.transaction(async (tx) => {
      const [orderRows] = await tx.execute(
        sql`SELECT * FROM outbound_orders WHERE id = ${id} FOR UPDATE`,
      );
      const orderRaw = (orderRows as unknown as Record<string, unknown>[])[0];
      if (!orderRaw) throw new NotFoundException('出库单不存在');

      const status = String(orderRaw.status);
      const orderNo = String(orderRaw.order_no);
      const warehouseId = Number(orderRaw.warehouse_id);

      if (status === 'COMPLETED' || status === 'CANCELLED') {
        throw new BadRequestException('当前状态不可取消');
      }

      if (status === 'ALLOCATED') {
        const items = await tx
          .select()
          .from(outboundOrderItems)
          .where(eq(outboundOrderItems.orderId, id));

        for (const item of items) {
          if (!item.inventoryId || cmpQty(item.allocatedQty, '0') <= 0) continue;

          const [invRows] = await tx.execute(
            sql`SELECT * FROM inventory WHERE id = ${item.inventoryId} FOR UPDATE`,
          );
          const invRaw = (invRows as unknown as Record<string, unknown>[])[0];
          if (!invRaw) continue;

          const unlockQty = formatQty(item.allocatedQty);
          const onHandQty = String(invRaw.on_hand_qty);
          const newLocked = subQty(String(invRaw.locked_qty), unlockQty);
          const newAvailable = addQty(String(invRaw.available_qty), unlockQty);

          await tx
            .update(inventory)
            .set({
              lockedQty: newLocked,
              availableQty: newAvailable,
              version: Number(invRaw.version) + 1,
              updatedAt: new Date(),
            })
            .where(eq(inventory.id, item.inventoryId));

          await tx.insert(inventoryTxns).values({
            inventoryId: item.inventoryId,
            warehouseId,
            locationId: Number(invRaw.location_id),
            skuId: item.skuId,
            batchNo: String(invRaw.batch_no ?? ''),
            bizType: 'UNLOCK',
            bizNo: orderNo,
            deltaOnHand: '0.0000',
            deltaLocked: `-${unlockQty}`,
            afterOnHand: onHandQty,
            afterLocked: newLocked,
            afterAvailable: newAvailable,
            idempotencyKey: `OUTBOUND_UNLOCK:${orderNo}:${item.id}`,
            remark: `出库单 ${orderNo} 取消释放锁库`,
            createdAt: new Date(),
          });
        }
      }

      await tx
        .update(outboundOrders)
        .set({ status: 'CANCELLED', updatedAt: new Date() })
        .where(eq(outboundOrders.id, id));

      return { id, orderNo, status: 'CANCELLED' };
    });
  }
}
