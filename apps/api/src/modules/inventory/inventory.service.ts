import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, desc, eq, like, or, sql } from 'drizzle-orm';
import {
  inventory,
  inventoryTxns,
  locations,
  skus,
  warehouses,
  zones,
  type WmsDb,
} from '@wms/db';
import {
  INVENTORY_TXN_BIZ_TYPE_LABELS,
  QUALITY_STATUS_LABELS,
  addQty,
  cmpQty,
  formatQty,
  generateOrderNo,
  subQty,
  type InventoryTxnBizType,
  type MoveInventoryDto,
  type QualityStatus,
} from '@wms/shared';
import { DB_INSTANCE } from '../../database/database.module';
import { toPageResult, type Pagination } from '../../common/pagination';
import { csvDate, csvDateTime, toCsv } from '../../common/csv';

interface InventoryFilter {
  warehouseId?: number;
  keyword?: string;
  skuId?: number;
}

interface TxnFilter {
  bizNo?: string;
  skuId?: number;
}

const MAX_EXPORT_ROWS = 5000;

@Injectable()
export class InventoryService {
  constructor(@Inject(DB_INSTANCE) private readonly db: WmsDb) {}

  private inventoryWhere(params: InventoryFilter) {
    const conds = [];
    if (params.warehouseId) {
      conds.push(eq(inventory.warehouseId, params.warehouseId));
    }
    if (params.skuId) {
      conds.push(eq(inventory.skuId, params.skuId));
    }
    if (params.keyword?.trim()) {
      const kw = `%${params.keyword.trim()}%`;
      conds.push(
        or(like(skus.skuCode, kw), like(skus.name, kw), like(locations.code, kw)),
      );
    }
    return conds.length ? and(...conds) : undefined;
  }

  private inventoryBaseQuery() {
    return this.db
      .select({
        id: inventory.id,
        warehouseId: inventory.warehouseId,
        warehouseName: warehouses.name,
        locationId: inventory.locationId,
        locationCode: locations.code,
        zoneName: zones.name,
        skuId: inventory.skuId,
        skuCode: skus.skuCode,
        skuName: skus.name,
        unit: skus.unit,
        safetyStock: skus.safetyStock,
        batchNo: inventory.batchNo,
        expiryDate: inventory.expiryDate,
        qualityStatus: inventory.qualityStatus,
        onHandQty: inventory.onHandQty,
        lockedQty: inventory.lockedQty,
        availableQty: inventory.availableQty,
        version: inventory.version,
        updatedAt: inventory.updatedAt,
      })
      .from(inventory)
      .innerJoin(warehouses, eq(inventory.warehouseId, warehouses.id))
      .innerJoin(locations, eq(inventory.locationId, locations.id))
      .innerJoin(zones, eq(locations.zoneId, zones.id))
      .innerJoin(skus, eq(inventory.skuId, skus.id));
  }

  private txnWhere(params: TxnFilter) {
    const conds = [];
    if (params.bizNo?.trim()) {
      conds.push(like(inventoryTxns.bizNo, `%${params.bizNo.trim()}%`));
    }
    if (params.skuId) {
      conds.push(eq(inventoryTxns.skuId, params.skuId));
    }
    return conds.length ? and(...conds) : undefined;
  }

  private txnBaseQuery() {
    return this.db
      .select({
        id: inventoryTxns.id,
        inventoryId: inventoryTxns.inventoryId,
        warehouseName: warehouses.name,
        locationCode: locations.code,
        skuCode: skus.skuCode,
        skuName: skus.name,
        unit: skus.unit,
        batchNo: inventoryTxns.batchNo,
        bizType: inventoryTxns.bizType,
        bizNo: inventoryTxns.bizNo,
        deltaOnHand: inventoryTxns.deltaOnHand,
        deltaLocked: inventoryTxns.deltaLocked,
        afterOnHand: inventoryTxns.afterOnHand,
        afterLocked: inventoryTxns.afterLocked,
        afterAvailable: inventoryTxns.afterAvailable,
        remark: inventoryTxns.remark,
        createdAt: inventoryTxns.createdAt,
      })
      .from(inventoryTxns)
      .innerJoin(warehouses, eq(inventoryTxns.warehouseId, warehouses.id))
      .innerJoin(locations, eq(inventoryTxns.locationId, locations.id))
      .innerJoin(skus, eq(inventoryTxns.skuId, skus.id));
  }

  async listInventory(params: InventoryFilter, p: Pagination) {
    const where = this.inventoryWhere(params);

    const [{ total }] = await this.db
      .select({ total: sql<number>`COUNT(*)` })
      .from(inventory)
      .innerJoin(warehouses, eq(inventory.warehouseId, warehouses.id))
      .innerJoin(locations, eq(inventory.locationId, locations.id))
      .innerJoin(zones, eq(locations.zoneId, zones.id))
      .innerJoin(skus, eq(inventory.skuId, skus.id))
      .where(where);

    const items = await this.inventoryBaseQuery()
      .where(where)
      .orderBy(desc(inventory.updatedAt), desc(inventory.id))
      .limit(p.pageSize)
      .offset(p.offset);

    return toPageResult(items, Number(total), p);
  }

  async exportInventoryCsv(params: InventoryFilter) {
    const items = await this.inventoryBaseQuery()
      .where(this.inventoryWhere(params))
      .orderBy(desc(inventory.updatedAt), desc(inventory.id))
      .limit(MAX_EXPORT_ROWS);

    return toCsv(
      [
        '仓库',
        '库区',
        '库位',
        'SKU编码',
        '商品名称',
        '批次号',
        '质量状态',
        '在库实物',
        '锁定数量',
        '可用库存',
        '单位',
        '安全库存',
        '效期',
        '更新时间',
      ],
      items.map((it) => [
        it.warehouseName,
        it.zoneName,
        it.locationCode,
        it.skuCode,
        it.skuName,
        it.batchNo,
        QUALITY_STATUS_LABELS[it.qualityStatus as QualityStatus] ?? it.qualityStatus,
        formatQty(it.onHandQty),
        formatQty(it.lockedQty),
        formatQty(it.availableQty),
        it.unit,
        formatQty(it.safetyStock),
        csvDate(it.expiryDate),
        csvDateTime(it.updatedAt),
      ]),
    );
  }

  async listTxns(params: TxnFilter, p: Pagination) {
    const where = this.txnWhere(params);

    const [{ total }] = await this.db
      .select({ total: sql<number>`COUNT(*)` })
      .from(inventoryTxns)
      .where(where);

    const items = await this.txnBaseQuery()
      .where(where)
      .orderBy(desc(inventoryTxns.id))
      .limit(p.pageSize)
      .offset(p.offset);

    return toPageResult(items, Number(total), p);
  }

  async exportTxnsCsv(params: TxnFilter) {
    const items = await this.txnBaseQuery()
      .where(this.txnWhere(params))
      .orderBy(desc(inventoryTxns.id))
      .limit(MAX_EXPORT_ROWS);

    return toCsv(
      [
        '业务类型',
        '关联单号',
        '仓库',
        '库位',
        'SKU编码',
        '商品名称',
        '批次号',
        '实物变动',
        '锁定变动',
        '结存在库',
        '结存可用',
        '备注',
        '时间',
      ],
      items.map((it) => [
        INVENTORY_TXN_BIZ_TYPE_LABELS[it.bizType as InventoryTxnBizType] ?? it.bizType,
        it.bizNo,
        it.warehouseName,
        it.locationCode,
        it.skuCode,
        it.skuName,
        it.batchNo,
        formatQty(it.deltaOnHand),
        formatQty(it.deltaLocked),
        formatQty(it.afterOnHand),
        formatQty(it.afterAvailable),
        it.remark,
        csvDateTime(it.createdAt),
      ]),
    );
  }

  async moveInventory(dto: MoveInventoryDto) {
    const qty = formatQty(dto.qty);
    const bizNo = generateOrderNo('MV');
    const outKey = dto.idempotencyKey ? `${dto.idempotencyKey}:OUT` : undefined;
    const inKey = dto.idempotencyKey ? `${dto.idempotencyKey}:IN` : undefined;

    return this.db.transaction(async (tx) => {
      // Idempotency check
      if (outKey) {
        const [dup] = await tx
          .select()
          .from(inventoryTxns)
          .where(eq(inventoryTxns.idempotencyKey, outKey));
        if (dup) {
          return { bizNo: dup.bizNo, duplicated: true };
        }
      }

      // Lock source inventory row
      const [srcRows] = await tx.execute(
        sql`SELECT * FROM inventory WHERE id = ${dto.inventoryId} FOR UPDATE`,
      );
      const srcRaw = (srcRows as unknown as Record<string, unknown>[])[0];
      if (!srcRaw) {
        throw new NotFoundException('源库存记录不存在');
      }

      const src = {
        id: Number(srcRaw.id),
        warehouseId: Number(srcRaw.warehouse_id),
        locationId: Number(srcRaw.location_id),
        skuId: Number(srcRaw.sku_id),
        batchNo: String(srcRaw.batch_no ?? ''),
        expiryDate: srcRaw.expiry_date ? String(srcRaw.expiry_date) : null,
        qualityStatus: String(srcRaw.quality_status) as 'GOOD' | 'DEFECTIVE' | 'FROZEN',
        onHandQty: String(srcRaw.on_hand_qty),
        lockedQty: String(srcRaw.locked_qty),
        availableQty: String(srcRaw.available_qty),
        version: Number(srcRaw.version),
      };

      if (src.locationId === dto.targetLocationId) {
        throw new BadRequestException('目标库位不能与源库位相同');
      }
      if (cmpQty(src.availableQty, qty) < 0) {
        throw new BadRequestException(`可用库存不足（当前可用 ${src.availableQty}）`);
      }

      const [targetLoc] = await tx
        .select()
        .from(locations)
        .where(eq(locations.id, dto.targetLocationId));
      if (!targetLoc || targetLoc.warehouseId !== src.warehouseId) {
        throw new BadRequestException('目标库位不存在或不在同一仓库');
      }

      // Update source inventory
      const newSrcOnHand = subQty(src.onHandQty, qty);
      const newSrcAvailable = subQty(src.availableQty, qty);
      await tx
        .update(inventory)
        .set({
          onHandQty: newSrcOnHand,
          availableQty: newSrcAvailable,
          version: src.version + 1,
          updatedAt: new Date(),
        })
        .where(eq(inventory.id, src.id));

      await tx.insert(inventoryTxns).values({
        inventoryId: src.id,
        warehouseId: src.warehouseId,
        locationId: src.locationId,
        skuId: src.skuId,
        batchNo: src.batchNo,
        bizType: 'MOVE_OUT',
        bizNo,
        deltaOnHand: `-${qty}`,
        deltaLocked: '0.0000',
        afterOnHand: newSrcOnHand,
        afterLocked: src.lockedQty,
        afterAvailable: newSrcAvailable,
        idempotencyKey: outKey,
        remark: dto.remark || `移库至 ${targetLoc.code}`,
        createdAt: new Date(),
      });

      // Upsert & lock target inventory
      const [dstExisting] = await tx
        .select()
        .from(inventory)
        .where(
          and(
            eq(inventory.warehouseId, src.warehouseId),
            eq(inventory.locationId, dto.targetLocationId),
            eq(inventory.skuId, src.skuId),
            eq(inventory.batchNo, src.batchNo),
            eq(inventory.qualityStatus, src.qualityStatus),
          ),
        );

      let dstId: number;
      let dstOnHand: string;
      let dstLocked: string;
      let dstAvailable: string;

      if (dstExisting) {
        dstId = dstExisting.id;
        dstOnHand = addQty(dstExisting.onHandQty, qty);
        dstLocked = dstExisting.lockedQty;
        dstAvailable = addQty(dstExisting.availableQty, qty);
        await tx
          .update(inventory)
          .set({
            onHandQty: dstOnHand,
            availableQty: dstAvailable,
            version: dstExisting.version + 1,
            updatedAt: new Date(),
          })
          .where(eq(inventory.id, dstId));
      } else {
        dstOnHand = qty;
        dstLocked = '0.0000';
        dstAvailable = qty;
        const [ins] = await tx.insert(inventory).values({
          warehouseId: src.warehouseId,
          locationId: dto.targetLocationId,
          skuId: src.skuId,
          batchNo: src.batchNo,
          expiryDate: src.expiryDate,
          qualityStatus: src.qualityStatus,
          onHandQty: dstOnHand,
          lockedQty: dstLocked,
          availableQty: dstAvailable,
          version: 1,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        dstId = Number(ins.insertId);
      }

      await tx.insert(inventoryTxns).values({
        inventoryId: dstId,
        warehouseId: src.warehouseId,
        locationId: dto.targetLocationId,
        skuId: src.skuId,
        batchNo: src.batchNo,
        bizType: 'MOVE_IN',
        bizNo,
        deltaOnHand: qty,
        deltaLocked: '0.0000',
        afterOnHand: dstOnHand,
        afterLocked: dstLocked,
        afterAvailable: dstAvailable,
        idempotencyKey: inKey,
        remark: dto.remark || `自源库存 #${src.id} 移入`,
        createdAt: new Date(),
      });

      await tx
        .update(locations)
        .set({ status: 'PARTIAL' })
        .where(eq(locations.id, dto.targetLocationId));

      return { bizNo, sourceInventoryId: src.id, targetInventoryId: dstId, qty };
    });
  }
}
