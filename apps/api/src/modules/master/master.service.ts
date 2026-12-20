import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { asc, desc, eq, like, or } from 'drizzle-orm';
import { locations, skus, warehouses, zones, type WmsDb } from '@wms/db';
import type {
  CreateLocationDto,
  CreateSkuDto,
  CreateWarehouseDto,
  CreateZoneDto,
  UpdateSkuDto,
} from '@wms/shared';
import { DB_INSTANCE } from '../../database/database.module';

@Injectable()
export class MasterService {
  constructor(@Inject(DB_INSTANCE) private readonly db: WmsDb) {}

  // Warehouses
  listWarehouses() {
    return this.db.select().from(warehouses).orderBy(asc(warehouses.id));
  }

  async createWarehouse(dto: CreateWarehouseDto) {
    const [res] = await this.db.insert(warehouses).values({
      ...dto,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const [row] = await this.db
      .select()
      .from(warehouses)
      .where(eq(warehouses.id, Number(res.insertId)));
    return row;
  }

  // Zones
  listZones(warehouseId?: number) {
    if (warehouseId) {
      return this.db
        .select({
          id: zones.id,
          warehouseId: zones.warehouseId,
          warehouseName: warehouses.name,
          code: zones.code,
          name: zones.name,
          type: zones.type,
          createdAt: zones.createdAt,
        })
        .from(zones)
        .innerJoin(warehouses, eq(zones.warehouseId, warehouses.id))
        .where(eq(zones.warehouseId, warehouseId))
        .orderBy(asc(zones.id));
    }
    return this.db
      .select({
        id: zones.id,
        warehouseId: zones.warehouseId,
        warehouseName: warehouses.name,
        code: zones.code,
        name: zones.name,
        type: zones.type,
        createdAt: zones.createdAt,
      })
      .from(zones)
      .innerJoin(warehouses, eq(zones.warehouseId, warehouses.id))
      .orderBy(asc(zones.id));
  }

  async createZone(dto: CreateZoneDto) {
    const [res] = await this.db.insert(zones).values({
      ...dto,
      createdAt: new Date(),
    });
    const [row] = await this.db.select().from(zones).where(eq(zones.id, Number(res.insertId)));
    return row;
  }

  // Locations
  listLocations(warehouseId?: number) {
    const base = this.db
      .select({
        id: locations.id,
        warehouseId: locations.warehouseId,
        warehouseName: warehouses.name,
        zoneId: locations.zoneId,
        zoneName: zones.name,
        zoneCode: zones.code,
        zoneType: zones.type,
        code: locations.code,
        aisle: locations.aisle,
        rack: locations.rack,
        level: locations.level,
        status: locations.status,
        createdAt: locations.createdAt,
      })
      .from(locations)
      .innerJoin(warehouses, eq(locations.warehouseId, warehouses.id))
      .innerJoin(zones, eq(locations.zoneId, zones.id));

    if (warehouseId) {
      return base.where(eq(locations.warehouseId, warehouseId)).orderBy(asc(locations.code));
    }
    return base.orderBy(asc(locations.code));
  }

  async createLocation(dto: CreateLocationDto) {
    const [zone] = await this.db.select().from(zones).where(eq(zones.id, dto.zoneId));
    if (!zone || zone.warehouseId !== dto.warehouseId) {
      throw new NotFoundException('库区不存在或不属于该仓库');
    }
    const [res] = await this.db.insert(locations).values({
      ...dto,
      createdAt: new Date(),
    });
    const [row] = await this.db
      .select()
      .from(locations)
      .where(eq(locations.id, Number(res.insertId)));
    return row;
  }

  // SKUs
  listSkus(keyword?: string) {
    const kw = keyword?.trim();
    if (kw) {
      return this.db
        .select()
        .from(skus)
        .where(
          or(
            like(skus.skuCode, `%${kw}%`),
            like(skus.name, `%${kw}%`),
            like(skus.barcode, `%${kw}%`),
          ),
        )
        .orderBy(desc(skus.id));
    }
    return this.db.select().from(skus).orderBy(desc(skus.id));
  }

  async createSku(dto: CreateSkuDto) {
    const [res] = await this.db.insert(skus).values({
      ...dto,
      safetyStock: dto.safetyStock ?? '0.0000',
      status: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const [row] = await this.db.select().from(skus).where(eq(skus.id, Number(res.insertId)));
    return row;
  }

  async updateSku(id: number, dto: UpdateSkuDto) {
    const [existing] = await this.db.select().from(skus).where(eq(skus.id, id));
    if (!existing) throw new NotFoundException('SKU 不存在');
    await this.db
      .update(skus)
      .set({ ...dto, updatedAt: new Date() })
      .where(eq(skus.id, id));
    const [row] = await this.db.select().from(skus).where(eq(skus.id, id));
    return row;
  }
}
