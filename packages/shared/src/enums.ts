export const USER_ROLES = ['ADMIN', 'MANAGER', 'OPERATOR'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: '系统管理员',
  MANAGER: '仓库主管',
  OPERATOR: '仓库操作员',
};

export const ZONE_TYPES = ['RECEIVING', 'STORAGE', 'PICKING', 'STAGING', 'RETURN'] as const;
export type ZoneType = (typeof ZONE_TYPES)[number];

export const ZONE_TYPE_LABELS: Record<ZoneType, string> = {
  RECEIVING: '收货区',
  STORAGE: '存储区',
  PICKING: '拣货区',
  STAGING: '暂存区',
  RETURN: '退货区',
};

export const LOCATION_STATUSES = ['EMPTY', 'PARTIAL', 'FULL', 'LOCKED'] as const;
export type LocationStatus = (typeof LOCATION_STATUSES)[number];

export const LOCATION_STATUS_LABELS: Record<LocationStatus, string> = {
  EMPTY: '空闲',
  PARTIAL: '部分占用',
  FULL: '已满',
  LOCKED: '已锁定',
};

export const QUALITY_STATUSES = ['GOOD', 'DEFECTIVE', 'FROZEN'] as const;
export type QualityStatus = (typeof QUALITY_STATUSES)[number];

export const QUALITY_STATUS_LABELS: Record<QualityStatus, string> = {
  GOOD: '良品',
  DEFECTIVE: '残次品',
  FROZEN: '冻结',
};

export const INBOUND_TYPES = ['PURCHASE', 'RETURN', 'TRANSFER_IN', 'OTHER'] as const;
export type InboundType = (typeof INBOUND_TYPES)[number];

export const INBOUND_TYPE_LABELS: Record<InboundType, string> = {
  PURCHASE: '采购入库',
  RETURN: '退货入库',
  TRANSFER_IN: '调拨入库',
  OTHER: '其他入库',
};

export const INBOUND_STATUSES = ['DRAFT', 'CONFIRMED', 'COMPLETED', 'CANCELLED'] as const;
export type InboundStatus = (typeof INBOUND_STATUSES)[number];

export const INBOUND_STATUS_LABELS: Record<InboundStatus, string> = {
  DRAFT: '草稿',
  CONFIRMED: '已确认',
  COMPLETED: '已入库',
  CANCELLED: '已取消',
};

export const OUTBOUND_TYPES = ['SALES', 'PICK_MATERIAL', 'TRANSFER_OUT', 'OTHER'] as const;
export type OutboundType = (typeof OUTBOUND_TYPES)[number];

export const OUTBOUND_TYPE_LABELS: Record<OutboundType, string> = {
  SALES: '销售出库',
  PICK_MATERIAL: '领料出库',
  TRANSFER_OUT: '调拨出库',
  OTHER: '其他出库',
};

export const OUTBOUND_STATUSES = ['DRAFT', 'ALLOCATED', 'COMPLETED', 'CANCELLED'] as const;
export type OutboundStatus = (typeof OUTBOUND_STATUSES)[number];

export const OUTBOUND_STATUS_LABELS: Record<OutboundStatus, string> = {
  DRAFT: '草稿',
  ALLOCATED: '已锁定库存',
  COMPLETED: '已出库',
  CANCELLED: '已取消',
};

export const STOCKTAKE_STATUSES = ['DRAFT', 'COMPLETED', 'CANCELLED'] as const;
export type StocktakeStatus = (typeof STOCKTAKE_STATUSES)[number];

export const STOCKTAKE_STATUS_LABELS: Record<StocktakeStatus, string> = {
  DRAFT: '盘点中',
  COMPLETED: '已过账',
  CANCELLED: '已取消',
};

export const INVENTORY_TXN_BIZ_TYPES = [
  'INBOUND',
  'OUTBOUND',
  'LOCK',
  'UNLOCK',
  'MOVE_OUT',
  'MOVE_IN',
  'ADJUST',
  'INIT',
] as const;
export type InventoryTxnBizType = (typeof INVENTORY_TXN_BIZ_TYPES)[number];

export const INVENTORY_TXN_BIZ_TYPE_LABELS: Record<InventoryTxnBizType, string> = {
  INBOUND: '入库上架',
  OUTBOUND: '出库扣减',
  LOCK: '出库锁库',
  UNLOCK: '解锁释放',
  MOVE_OUT: '移库迁出',
  MOVE_IN: '移库迁入',
  ADJUST: '盘点调整',
  INIT: '期初导入',
};
