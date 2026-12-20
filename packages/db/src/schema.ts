import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  date,
  datetime,
  decimal,
  index,
  int,
  json,
  mysqlTable,
  tinyint,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/mysql-core';
import type {
  InboundStatus,
  InboundType,
  InventoryTxnBizType,
  LocationStatus,
  OutboundStatus,
  OutboundType,
  QualityStatus,
  StocktakeStatus,
  UserRole,
  ZoneType,
} from '@wms/shared';

export const users = mysqlTable('users', {
  id: bigint('id', { mode: 'number', unsigned: true }).autoincrement().primaryKey(),
  username: varchar('username', { length: 64 }).notNull().unique('uk_users_username'),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  displayName: varchar('display_name', { length: 64 }).notNull().default(''),
  role: varchar('role', { length: 24 }).$type<UserRole>().notNull().default('OPERATOR'),
  status: tinyint('status').notNull().default(1),
  lastLoginAt: datetime('last_login_at', { fsp: 3 }),
  createdAt: datetime('created_at', { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`),
  updatedAt: datetime('updated_at', { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`),
});

export const warehouses = mysqlTable('warehouses', {
  id: bigint('id', { mode: 'number', unsigned: true }).autoincrement().primaryKey(),
  code: varchar('code', { length: 32 }).notNull().unique('uk_warehouses_code'),
  name: varchar('name', { length: 64 }).notNull(),
  address: varchar('address', { length: 255 }).notNull().default(''),
  status: tinyint('status').notNull().default(1),
  createdAt: datetime('created_at', { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`),
  updatedAt: datetime('updated_at', { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`),
});

export const zones = mysqlTable(
  'zones',
  {
    id: bigint('id', { mode: 'number', unsigned: true }).autoincrement().primaryKey(),
    warehouseId: bigint('warehouse_id', { mode: 'number', unsigned: true })
      .notNull()
      .references(() => warehouses.id),
    code: varchar('code', { length: 32 }).notNull(),
    name: varchar('name', { length: 64 }).notNull(),
    type: varchar('type', { length: 24 }).$type<ZoneType>().notNull().default('STORAGE'),
    createdAt: datetime('created_at', { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`),
  },
  (table) => [uniqueIndex('uk_zones_wh_code').on(table.warehouseId, table.code)],
);

export const locations = mysqlTable(
  'locations',
  {
    id: bigint('id', { mode: 'number', unsigned: true }).autoincrement().primaryKey(),
    warehouseId: bigint('warehouse_id', { mode: 'number', unsigned: true })
      .notNull()
      .references(() => warehouses.id),
    zoneId: bigint('zone_id', { mode: 'number', unsigned: true })
      .notNull()
      .references(() => zones.id),
    code: varchar('code', { length: 64 }).notNull(),
    aisle: varchar('aisle', { length: 16 }).notNull().default(''),
    rack: varchar('rack', { length: 16 }).notNull().default(''),
    level: varchar('level', { length: 16 }).notNull().default(''),
    status: varchar('status', { length: 24 }).$type<LocationStatus>().notNull().default('EMPTY'),
    createdAt: datetime('created_at', { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`),
  },
  (table) => [
    uniqueIndex('uk_locations_wh_code').on(table.warehouseId, table.code),
    index('idx_locations_zone').on(table.zoneId),
  ],
);

export const skus = mysqlTable(
  'skus',
  {
    id: bigint('id', { mode: 'number', unsigned: true }).autoincrement().primaryKey(),
    skuCode: varchar('sku_code', { length: 64 }).notNull().unique('uk_skus_code'),
    barcode: varchar('barcode', { length: 64 }).notNull().default(''),
    name: varchar('name', { length: 128 }).notNull(),
    spec: varchar('spec', { length: 128 }).notNull().default(''),
    category: varchar('category', { length: 64 }).notNull().default(''),
    unit: varchar('unit', { length: 16 }).notNull().default('PCS'),
    batchManaged: boolean('batch_managed').notNull().default(false),
    safetyStock: decimal('safety_stock', { precision: 18, scale: 4 }).notNull().default('0.0000'),
    attrs: json('attrs').$type<Record<string, unknown>>(),
    status: tinyint('status').notNull().default(1),
    createdAt: datetime('created_at', { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`),
    updatedAt: datetime('updated_at', { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`),
  },
  (table) => [index('idx_skus_barcode').on(table.barcode)],
);

export const inventory = mysqlTable(
  'inventory',
  {
    id: bigint('id', { mode: 'number', unsigned: true }).autoincrement().primaryKey(),
    warehouseId: bigint('warehouse_id', { mode: 'number', unsigned: true })
      .notNull()
      .references(() => warehouses.id),
    locationId: bigint('location_id', { mode: 'number', unsigned: true })
      .notNull()
      .references(() => locations.id),
    skuId: bigint('sku_id', { mode: 'number', unsigned: true })
      .notNull()
      .references(() => skus.id),
    batchNo: varchar('batch_no', { length: 64 }).notNull().default(''),
    expiryDate: date('expiry_date', { mode: 'string' }),
    qualityStatus: varchar('quality_status', { length: 24 })
      .$type<QualityStatus>()
      .notNull()
      .default('GOOD'),
    onHandQty: decimal('on_hand_qty', { precision: 18, scale: 4 }).notNull().default('0.0000'),
    lockedQty: decimal('locked_qty', { precision: 18, scale: 4 }).notNull().default('0.0000'),
    availableQty: decimal('available_qty', { precision: 18, scale: 4 }).notNull().default('0.0000'),
    version: int('version').notNull().default(0),
    createdAt: datetime('created_at', { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`),
    updatedAt: datetime('updated_at', { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`),
  },
  (table) => [
    uniqueIndex('uk_inventory_dim').on(
      table.warehouseId,
      table.locationId,
      table.skuId,
      table.batchNo,
      table.qualityStatus,
    ),
    index('idx_inventory_sku').on(table.skuId),
    index('idx_inventory_loc').on(table.locationId),
  ],
);

export const inventoryTxns = mysqlTable(
  'inventory_txns',
  {
    id: bigint('id', { mode: 'number', unsigned: true }).autoincrement().primaryKey(),
    inventoryId: bigint('inventory_id', { mode: 'number', unsigned: true })
      .notNull()
      .references(() => inventory.id),
    warehouseId: bigint('warehouse_id', { mode: 'number', unsigned: true }).notNull(),
    locationId: bigint('location_id', { mode: 'number', unsigned: true }).notNull(),
    skuId: bigint('sku_id', { mode: 'number', unsigned: true }).notNull(),
    batchNo: varchar('batch_no', { length: 64 }).notNull().default(''),
    bizType: varchar('biz_type', { length: 24 }).$type<InventoryTxnBizType>().notNull(),
    bizNo: varchar('biz_no', { length: 64 }).notNull(),
    deltaOnHand: decimal('delta_on_hand', { precision: 18, scale: 4 }).notNull().default('0.0000'),
    deltaLocked: decimal('delta_locked', { precision: 18, scale: 4 }).notNull().default('0.0000'),
    afterOnHand: decimal('after_on_hand', { precision: 18, scale: 4 }).notNull(),
    afterLocked: decimal('after_locked', { precision: 18, scale: 4 }).notNull(),
    afterAvailable: decimal('after_available', { precision: 18, scale: 4 }).notNull(),
    idempotencyKey: varchar('idempotency_key', { length: 128 }),
    remark: varchar('remark', { length: 255 }).notNull().default(''),
    createdAt: datetime('created_at', { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`),
  },
  (table) => [
    uniqueIndex('uk_txn_idempotency').on(table.idempotencyKey),
    index('idx_txn_inventory').on(table.inventoryId),
    index('idx_txn_biz_no').on(table.bizNo),
    index('idx_txn_created_at').on(table.createdAt),
  ],
);

export const inboundOrders = mysqlTable(
  'inbound_orders',
  {
    id: bigint('id', { mode: 'number', unsigned: true }).autoincrement().primaryKey(),
    orderNo: varchar('order_no', { length: 64 }).notNull().unique('uk_inbound_order_no'),
    warehouseId: bigint('warehouse_id', { mode: 'number', unsigned: true })
      .notNull()
      .references(() => warehouses.id),
    type: varchar('type', { length: 24 }).$type<InboundType>().notNull().default('PURCHASE'),
    status: varchar('status', { length: 24 }).$type<InboundStatus>().notNull().default('DRAFT'),
    supplierName: varchar('supplier_name', { length: 128 }).notNull().default(''),
    remark: varchar('remark', { length: 255 }).notNull().default(''),
    confirmedAt: datetime('confirmed_at', { fsp: 3 }),
    createdAt: datetime('created_at', { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`),
    updatedAt: datetime('updated_at', { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`),
  },
  (table) => [index('idx_inbound_status').on(table.status)],
);

export const inboundOrderItems = mysqlTable(
  'inbound_order_items',
  {
    id: bigint('id', { mode: 'number', unsigned: true }).autoincrement().primaryKey(),
    orderId: bigint('order_id', { mode: 'number', unsigned: true })
      .notNull()
      .references(() => inboundOrders.id),
    skuId: bigint('sku_id', { mode: 'number', unsigned: true })
      .notNull()
      .references(() => skus.id),
    locationId: bigint('location_id', { mode: 'number', unsigned: true })
      .notNull()
      .references(() => locations.id),
    batchNo: varchar('batch_no', { length: 64 }).notNull().default(''),
    expiryDate: date('expiry_date', { mode: 'string' }),
    qualityStatus: varchar('quality_status', { length: 24 })
      .$type<QualityStatus>()
      .notNull()
      .default('GOOD'),
    plannedQty: decimal('planned_qty', { precision: 18, scale: 4 }).notNull(),
    receivedQty: decimal('received_qty', { precision: 18, scale: 4 }).notNull().default('0.0000'),
  },
  (table) => [index('idx_inbound_items_order').on(table.orderId)],
);

export const outboundOrders = mysqlTable(
  'outbound_orders',
  {
    id: bigint('id', { mode: 'number', unsigned: true }).autoincrement().primaryKey(),
    orderNo: varchar('order_no', { length: 64 }).notNull().unique('uk_outbound_order_no'),
    warehouseId: bigint('warehouse_id', { mode: 'number', unsigned: true })
      .notNull()
      .references(() => warehouses.id),
    type: varchar('type', { length: 24 }).$type<OutboundType>().notNull().default('SALES'),
    status: varchar('status', { length: 24 }).$type<OutboundStatus>().notNull().default('DRAFT'),
    customerName: varchar('customer_name', { length: 128 }).notNull().default(''),
    remark: varchar('remark', { length: 255 }).notNull().default(''),
    allocatedAt: datetime('allocated_at', { fsp: 3 }),
    completedAt: datetime('completed_at', { fsp: 3 }),
    createdAt: datetime('created_at', { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`),
    updatedAt: datetime('updated_at', { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`),
  },
  (table) => [index('idx_outbound_status').on(table.status)],
);

export const outboundOrderItems = mysqlTable(
  'outbound_order_items',
  {
    id: bigint('id', { mode: 'number', unsigned: true }).autoincrement().primaryKey(),
    orderId: bigint('order_id', { mode: 'number', unsigned: true })
      .notNull()
      .references(() => outboundOrders.id),
    skuId: bigint('sku_id', { mode: 'number', unsigned: true })
      .notNull()
      .references(() => skus.id),
    locationId: bigint('location_id', { mode: 'number', unsigned: true }).references(
      () => locations.id,
    ),
    inventoryId: bigint('inventory_id', { mode: 'number', unsigned: true }).references(
      () => inventory.id,
    ),
    batchNo: varchar('batch_no', { length: 64 }).notNull().default(''),
    qualityStatus: varchar('quality_status', { length: 24 })
      .$type<QualityStatus>()
      .notNull()
      .default('GOOD'),
    plannedQty: decimal('planned_qty', { precision: 18, scale: 4 }).notNull(),
    allocatedQty: decimal('allocated_qty', { precision: 18, scale: 4 }).notNull().default('0.0000'),
    shippedQty: decimal('shipped_qty', { precision: 18, scale: 4 }).notNull().default('0.0000'),
  },
  (table) => [index('idx_outbound_items_order').on(table.orderId)],
);

export const stocktakeOrders = mysqlTable(
  'stocktake_orders',
  {
    id: bigint('id', { mode: 'number', unsigned: true }).autoincrement().primaryKey(),
    orderNo: varchar('order_no', { length: 64 }).notNull().unique('uk_stocktake_order_no'),
    warehouseId: bigint('warehouse_id', { mode: 'number', unsigned: true })
      .notNull()
      .references(() => warehouses.id),
    status: varchar('status', { length: 24 }).$type<StocktakeStatus>().notNull().default('DRAFT'),
    remark: varchar('remark', { length: 255 }).notNull().default(''),
    completedAt: datetime('completed_at', { fsp: 3 }),
    createdAt: datetime('created_at', { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`),
  },
  (table) => [index('idx_stocktake_status').on(table.status)],
);

export const stocktakeOrderItems = mysqlTable(
  'stocktake_order_items',
  {
    id: bigint('id', { mode: 'number', unsigned: true }).autoincrement().primaryKey(),
    orderId: bigint('order_id', { mode: 'number', unsigned: true })
      .notNull()
      .references(() => stocktakeOrders.id),
    inventoryId: bigint('inventory_id', { mode: 'number', unsigned: true })
      .notNull()
      .references(() => inventory.id),
    systemQty: decimal('system_qty', { precision: 18, scale: 4 }).notNull(),
    countedQty: decimal('counted_qty', { precision: 18, scale: 4 }).notNull(),
    diffQty: decimal('diff_qty', { precision: 18, scale: 4 }).notNull(),
  },
  (table) => [index('idx_stocktake_items_order').on(table.orderId)],
);
