export const USER_ROLE_LABELS: Record<string, string> = {
  ADMIN: '系统管理员',
  MANAGER: '仓库主管',
  OPERATOR: '仓库操作员',
};

export const ZONE_TYPE_LABELS: Record<string, string> = {
  RECEIVING: '收货区',
  STORAGE: '存储区',
  PICKING: '拣货区',
  STAGING: '暂存区',
  RETURN: '退货区',
};

export const LOCATION_STATUS_META: Record<string, { label: string; color: string }> = {
  EMPTY: { label: '空闲', color: 'default' },
  PARTIAL: { label: '部分占用', color: 'blue' },
  FULL: { label: '已满', color: 'orange' },
  LOCKED: { label: '已锁定', color: 'red' },
};

export const QUALITY_STATUS_META: Record<string, { label: string; color: string }> = {
  GOOD: { label: '良品', color: 'green' },
  DEFECTIVE: { label: '残次品', color: 'orange' },
  FROZEN: { label: '冻结', color: 'red' },
};

export const INBOUND_TYPE_LABELS: Record<string, string> = {
  PURCHASE: '采购入库',
  RETURN: '退货入库',
  TRANSFER_IN: '调拨入库',
  OTHER: '其他入库',
};

export const INBOUND_STATUS_META: Record<string, { label: string; color: string }> = {
  DRAFT: { label: '草稿待入库', color: 'processing' },
  CONFIRMED: { label: '已确认', color: 'blue' },
  COMPLETED: { label: '已入库', color: 'success' },
  CANCELLED: { label: '已取消', color: 'default' },
};

export const OUTBOUND_TYPE_LABELS: Record<string, string> = {
  SALES: '销售出库',
  PICK_MATERIAL: '领料出库',
  TRANSFER_OUT: '调拨出库',
  OTHER: '其他出库',
};

export const OUTBOUND_STATUS_META: Record<string, { label: string; color: string }> = {
  DRAFT: { label: '草稿', color: 'default' },
  ALLOCATED: { label: '已锁库', color: 'warning' },
  COMPLETED: { label: '已出库', color: 'success' },
  CANCELLED: { label: '已取消', color: 'error' },
};

export const TXN_BIZ_TYPE_META: Record<string, { label: string; color: string }> = {
  INIT: { label: '期初', color: 'purple' },
  INBOUND: { label: '入库上架', color: 'green' },
  OUTBOUND: { label: '出库扣减', color: 'red' },
  LOCK: { label: '出库锁库', color: 'orange' },
  UNLOCK: { label: '解锁释放', color: 'cyan' },
  MOVE_OUT: { label: '移库迁出', color: 'volcano' },
  MOVE_IN: { label: '移库迁入', color: 'blue' },
  ADJUST: { label: '盘点调整', color: 'gold' },
};

export const STOCKTAKE_STATUS_META: Record<string, { label: string; color: string }> = {
  DRAFT: { label: '盘点中', color: 'processing' },
  COMPLETED: { label: '已过账', color: 'success' },
  CANCELLED: { label: '已取消', color: 'default' },
};
