import { Controller, Get, Inject } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { desc, eq, sql } from 'drizzle-orm';
import {
  inboundOrders,
  inventory,
  inventoryTxns,
  locations,
  outboundOrders,
  skus,
  warehouses,
  type WmsDb,
} from '@wms/db';
import { DB_INSTANCE } from '../../database/database.module';

@ApiTags('Dashboard - 工作台')
@Controller('dashboard')
export class DashboardController {
  constructor(@Inject(DB_INSTANCE) private readonly db: WmsDb) {}

  @Get('summary')
  async getSummary() {
    const [whCount] = await this.db
      .select({ count: sql<number>`COUNT(*)` })
      .from(warehouses);
    const [locCount] = await this.db
      .select({ count: sql<number>`COUNT(*)` })
      .from(locations);
    const [skuCount] = await this.db
      .select({ count: sql<number>`COUNT(*)` })
      .from(skus);
    const [invAgg] = await this.db
      .select({
        totalOnHand: sql<string>`COALESCE(SUM(${inventory.onHandQty}), 0)`,
        totalLocked: sql<string>`COALESCE(SUM(${inventory.lockedQty}), 0)`,
        totalAvailable: sql<string>`COALESCE(SUM(${inventory.availableQty}), 0)`,
      })
      .from(inventory);
    const [pendingIn] = await this.db
      .select({ count: sql<number>`COUNT(*)` })
      .from(inboundOrders)
      .where(eq(inboundOrders.status, 'DRAFT'));
    const [pendingOut] = await this.db
      .select({ count: sql<number>`COUNT(*)` })
      .from(outboundOrders)
      .where(sql`${outboundOrders.status} IN ('DRAFT', 'ALLOCATED')`);

    const lowStockRows = await this.db
      .select({
        skuId: skus.id,
        skuCode: skus.skuCode,
        skuName: skus.name,
        unit: skus.unit,
        safetyStock: skus.safetyStock,
        onHandQty: sql<string>`COALESCE(SUM(${inventory.onHandQty}), 0)`,
      })
      .from(skus)
      .leftJoin(inventory, eq(skus.id, inventory.skuId))
      .groupBy(skus.id)
      .having(sql`COALESCE(SUM(${inventory.onHandQty}), 0) < ${skus.safetyStock}`);

    const recentTxns = await this.db
      .select({
        id: inventoryTxns.id,
        bizType: inventoryTxns.bizType,
        bizNo: inventoryTxns.bizNo,
        skuCode: skus.skuCode,
        skuName: skus.name,
        locationCode: locations.code,
        deltaOnHand: inventoryTxns.deltaOnHand,
        deltaLocked: inventoryTxns.deltaLocked,
        afterOnHand: inventoryTxns.afterOnHand,
        remark: inventoryTxns.remark,
        createdAt: inventoryTxns.createdAt,
      })
      .from(inventoryTxns)
      .innerJoin(skus, eq(inventoryTxns.skuId, skus.id))
      .innerJoin(locations, eq(inventoryTxns.locationId, locations.id))
      .orderBy(desc(inventoryTxns.id))
      .limit(10);

    return {
      warehouseCount: Number(whCount.count),
      locationCount: Number(locCount.count),
      skuCount: Number(skuCount.count),
      totalOnHand: invAgg.totalOnHand,
      totalLocked: invAgg.totalLocked,
      totalAvailable: invAgg.totalAvailable,
      pendingInboundCount: Number(pendingIn.count),
      pendingOutboundCount: Number(pendingOut.count),
      lowStockItems: lowStockRows,
      recentTxns,
    };
  }
}
