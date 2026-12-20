import { z } from 'zod';
import {
  INBOUND_TYPES,
  LOCATION_STATUSES,
  OUTBOUND_TYPES,
  QUALITY_STATUSES,
  USER_ROLES,
  ZONE_TYPES,
} from './enums';

const positiveQtySchema = z
  .union([z.number(), z.string()])
  .transform((v) => String(v).trim())
  .refine((v) => /^\d+(\.\d{1,4})?$/.test(v) && Number(v) > 0, {
    message: '数量必须为大于 0 的数字（最多 4 位小数）',
  });

const nonNegativeQtySchema = z
  .union([z.number(), z.string()])
  .transform((v) => String(v).trim())
  .refine((v) => /^\d+(\.\d{1,4})?$/.test(v) && Number(v) >= 0, {
    message: '数量必须为不小于 0 的数字（最多 4 位小数）',
  });

export const loginSchema = z.object({
  username: z.string().trim().min(1, '请输入用户名').max(64),
  password: z.string().min(1, '请输入密码').max(128),
});

export type LoginDto = z.infer<typeof loginSchema>;

const passwordSchema = z
  .string()
  .min(8, '密码至少 8 位')
  .max(128)
  .regex(/[A-Za-z]/, '密码需包含字母')
  .regex(/\d/, '密码需包含数字');

export const createUserSchema = z.object({
  username: z.string().trim().min(3, '用户名至少 3 个字符').max(64),
  password: passwordSchema,
  displayName: z.string().trim().max(64).optional().default(''),
  role: z.enum(USER_ROLES).default('OPERATOR'),
});

export type CreateUserDto = z.infer<typeof createUserSchema>;

export const updateUserSchema = z.object({
  displayName: z.string().trim().max(64).optional(),
  role: z.enum(USER_ROLES).optional(),
  status: z.number().int().min(0).max(1).optional(),
  password: passwordSchema.optional(),
});

export type UpdateUserDto = z.infer<typeof updateUserSchema>;

export const changePasswordSchema = z.object({
  oldPassword: z.string().min(1, '请输入原密码').max(128),
  newPassword: passwordSchema,
});

export type ChangePasswordDto = z.infer<typeof changePasswordSchema>;

export const createWarehouseSchema = z.object({
  code: z.string().trim().min(1).max(32),
  name: z.string().trim().min(1).max(64),
  address: z.string().trim().max(255).optional().default(''),
  status: z.number().int().min(0).max(1).optional().default(1),
});

export const createZoneSchema = z.object({
  warehouseId: z.coerce.number().int().positive(),
  code: z.string().trim().min(1).max(32),
  name: z.string().trim().min(1).max(64),
  type: z.enum(ZONE_TYPES).default('STORAGE'),
});

export const createLocationSchema = z.object({
  warehouseId: z.coerce.number().int().positive(),
  zoneId: z.coerce.number().int().positive(),
  code: z.string().trim().min(1).max(64),
  aisle: z.string().trim().max(16).optional().default(''),
  rack: z.string().trim().max(16).optional().default(''),
  level: z.string().trim().max(16).optional().default(''),
  status: z.enum(LOCATION_STATUSES).optional().default('EMPTY'),
});

export const createSkuSchema = z.object({
  skuCode: z.string().trim().min(1).max(64),
  barcode: z.string().trim().max(64).optional().default(''),
  name: z.string().trim().min(1).max(128),
  spec: z.string().trim().max(128).optional().default(''),
  category: z.string().trim().max(64).optional().default(''),
  unit: z.string().trim().min(1).max(16).default('PCS'),
  batchManaged: z.boolean().optional().default(false),
  safetyStock: nonNegativeQtySchema.optional().default('0'),
  attrs: z.record(z.unknown()).optional(),
});

export const updateSkuSchema = createSkuSchema.partial();

export const createInboundOrderSchema = z.object({
  warehouseId: z.coerce.number().int().positive(),
  type: z.enum(INBOUND_TYPES).default('PURCHASE'),
  supplierName: z.string().trim().max(128).optional().default(''),
  remark: z.string().trim().max(255).optional().default(''),
  items: z
    .array(
      z.object({
        skuId: z.coerce.number().int().positive(),
        locationId: z.coerce.number().int().positive(),
        batchNo: z.string().trim().max(64).optional().default(''),
        expiryDate: z.string().trim().optional().nullable(),
        qualityStatus: z.enum(QUALITY_STATUSES).optional().default('GOOD'),
        plannedQty: positiveQtySchema,
      }),
    )
    .min(1, '至少需要一条入库明细'),
});

export const confirmInboundSchema = z.object({
  idempotencyKey: z.string().trim().min(1).max(128).optional(),
  items: z
    .array(
      z.object({
        itemId: z.coerce.number().int().positive(),
        receivedQty: positiveQtySchema,
        locationId: z.coerce.number().int().positive().optional(),
      }),
    )
    .min(1)
    .optional(),
});

export const createOutboundOrderSchema = z.object({
  warehouseId: z.coerce.number().int().positive(),
  type: z.enum(OUTBOUND_TYPES).default('SALES'),
  customerName: z.string().trim().max(128).optional().default(''),
  remark: z.string().trim().max(255).optional().default(''),
  items: z
    .array(
      z.object({
        skuId: z.coerce.number().int().positive(),
        locationId: z.coerce.number().int().positive().optional().nullable(),
        batchNo: z.string().trim().max(64).optional().default(''),
        qualityStatus: z.enum(QUALITY_STATUSES).optional().default('GOOD'),
        plannedQty: positiveQtySchema,
      }),
    )
    .min(1, '至少需要一条出库明细'),
});

export const moveInventorySchema = z.object({
  inventoryId: z.coerce.number().int().positive(),
  targetLocationId: z.coerce.number().int().positive(),
  qty: positiveQtySchema,
  remark: z.string().trim().max(255).optional().default(''),
  idempotencyKey: z.string().trim().min(1).max(128).optional(),
});

export const createStocktakeOrderSchema = z.object({
  warehouseId: z.coerce.number().int().positive(),
  remark: z.string().trim().max(255).optional().default(''),
  items: z
    .array(
      z.object({
        inventoryId: z.coerce.number().int().positive(),
        countedQty: nonNegativeQtySchema,
      }),
    )
    .min(1, '至少需要一条盘点明细'),
});

export type CreateWarehouseDto = z.infer<typeof createWarehouseSchema>;
export type CreateZoneDto = z.infer<typeof createZoneSchema>;
export type CreateLocationDto = z.infer<typeof createLocationSchema>;
export type CreateSkuDto = z.infer<typeof createSkuSchema>;
export type UpdateSkuDto = z.infer<typeof updateSkuSchema>;
export type CreateInboundOrderDto = z.infer<typeof createInboundOrderSchema>;
export type ConfirmInboundDto = z.infer<typeof confirmInboundSchema>;
export type CreateOutboundOrderDto = z.infer<typeof createOutboundOrderSchema>;
export type MoveInventoryDto = z.infer<typeof moveInventorySchema>;
export type CreateStocktakeOrderDto = z.infer<typeof createStocktakeOrderSchema>;
