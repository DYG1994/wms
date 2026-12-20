import path from 'node:path';
import dotenv from 'dotenv';
import { eq, and } from 'drizzle-orm';
import { createDb } from './client';
import {
  warehouses,
  zones,
  locations,
  skus,
  inventory,
  inventoryTxns,
  inboundOrders,
  inboundOrderItems,
  users,
} from './schema';
import { hashPassword } from './password';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

async function main() {
  const { pool, db } = createDb();
  try {
    console.log('Seeding WMS database...');

    // 0. 演示账号：admin(管理员) / manager(主管) / operator(操作员)，已存在则跳过
    const demoUsers = [
      { username: 'admin', password: 'admin123', displayName: '系统管理员', role: 'ADMIN' as const },
      { username: 'manager', password: 'manager123', displayName: '仓库主管', role: 'MANAGER' as const },
      { username: 'operator', password: 'operator123', displayName: '仓库操作员', role: 'OPERATOR' as const },
    ];
    for (const demo of demoUsers) {
      const [existing] = await db.select().from(users).where(eq(users.username, demo.username));
      if (existing) continue;
      await db.insert(users).values({
        username: demo.username,
        passwordHash: hashPassword(demo.password),
        displayName: demo.displayName,
        role: demo.role,
        status: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      console.log(`Demo user created: ${demo.username} / ${demo.password} (${demo.role})`);
    }

    // 1. Warehouse
    let [wh] = await db.select().from(warehouses).where(eq(warehouses.code, 'WH-SH-01'));
    if (!wh) {
      const [res] = await db.insert(warehouses).values({
        code: 'WH-SH-01',
        name: '上海中心仓',
        address: '上海市青浦区工业园区 88 号',
        status: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      [wh] = await db.select().from(warehouses).where(eq(warehouses.id, Number(res.insertId)));
    }

    // 2. Zones
    const zoneDefs = [
      { code: 'Z-RCV', name: '收货区', type: 'RECEIVING' as const },
      { code: 'Z-STO', name: '标准存储区', type: 'STORAGE' as const },
      { code: 'Z-PCK', name: '快速拣货区', type: 'PICKING' as const },
    ];
    const zoneMap = new Map<string, number>();
    for (const z of zoneDefs) {
      let [existing] = await db
        .select()
        .from(zones)
        .where(and(eq(zones.warehouseId, wh.id), eq(zones.code, z.code)));
      if (!existing) {
        const [res] = await db.insert(zones).values({
          warehouseId: wh.id,
          code: z.code,
          name: z.name,
          type: z.type,
          createdAt: new Date(),
        });
        zoneMap.set(z.code, Number(res.insertId));
      } else {
        zoneMap.set(z.code, existing.id);
      }
    }

    // 3. Locations
    const locDefs = [
      { zone: 'Z-RCV', code: 'RCV-01-01', aisle: 'R', rack: '01', level: '01', status: 'EMPTY' as const },
      { zone: 'Z-STO', code: 'A-01-01', aisle: 'A', rack: '01', level: '01', status: 'PARTIAL' as const },
      { zone: 'Z-STO', code: 'A-01-02', aisle: 'A', rack: '01', level: '02', status: 'PARTIAL' as const },
      { zone: 'Z-STO', code: 'A-02-01', aisle: 'A', rack: '02', level: '01', status: 'EMPTY' as const },
      { zone: 'Z-PCK', code: 'P-01-01', aisle: 'P', rack: '01', level: '01', status: 'PARTIAL' as const },
    ];
    const locMap = new Map<string, number>();
    for (const l of locDefs) {
      let [existing] = await db
        .select()
        .from(locations)
        .where(and(eq(locations.warehouseId, wh.id), eq(locations.code, l.code)));
      if (!existing) {
        const [res] = await db.insert(locations).values({
          warehouseId: wh.id,
          zoneId: zoneMap.get(l.zone)!,
          code: l.code,
          aisle: l.aisle,
          rack: l.rack,
          level: l.level,
          status: l.status,
          createdAt: new Date(),
        });
        locMap.set(l.code, Number(res.insertId));
      } else {
        locMap.set(l.code, existing.id);
      }
    }

    // 4. SKUs
    const skuDefs = [
      {
        skuCode: 'SKU-1001',
        barcode: '6901234567890',
        name: '工业条码扫描枪',
        spec: '无线 2.4G / 二维码',
        category: '硬件设备',
        unit: 'PCS',
        batchManaged: false,
        safetyStock: '10.0000',
        attrs: { brand: 'Honeywell', weightKg: 0.35 },
      },
      {
        skuCode: 'SKU-1002',
        barcode: '6901234567891',
        name: '热敏标签纸 100x150',
        spec: '300张/卷',
        category: '耗材',
        unit: 'ROLL',
        batchManaged: true,
        safetyStock: '50.0000',
        attrs: { size: '100x150mm' },
      },
      {
        skuCode: 'SKU-1003',
        barcode: '6901234567892',
        name: '五号快递纸箱',
        spec: '290x170x190mm',
        category: '包装材料',
        unit: 'PCS',
        batchManaged: false,
        safetyStock: '100.0000',
        attrs: { layer: 3 },
      },
    ];
    const skuMap = new Map<string, number>();
    for (const s of skuDefs) {
      let [existing] = await db.select().from(skus).where(eq(skus.skuCode, s.skuCode));
      if (!existing) {
        const [res] = await db.insert(skus).values({
          ...s,
          status: 1,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        skuMap.set(s.skuCode, Number(res.insertId));
      } else {
        skuMap.set(s.skuCode, existing.id);
      }
    }

    // 5. Initial Inventory + Immutable Ledger
    const initStocks = [
      { sku: 'SKU-1001', loc: 'A-01-01', batchNo: '', expiryDate: null, qty: '45.0000', key: 'SEED-INIT-1001' },
      { sku: 'SKU-1002', loc: 'A-01-02', batchNo: 'BATCH-202612A', expiryDate: '2027-12-31', qty: '120.0000', key: 'SEED-INIT-1002' },
      { sku: 'SKU-1003', loc: 'P-01-01', batchNo: '', expiryDate: null, qty: '80.0000', key: 'SEED-INIT-1003' },
    ];
    for (const st of initStocks) {
      const [existingTxn] = await db
        .select()
        .from(inventoryTxns)
        .where(eq(inventoryTxns.idempotencyKey, st.key));
      if (existingTxn) continue;

      const skuId = skuMap.get(st.sku)!;
      const locId = locMap.get(st.loc)!;
      const [invRes] = await db.insert(inventory).values({
        warehouseId: wh.id,
        locationId: locId,
        skuId,
        batchNo: st.batchNo,
        expiryDate: st.expiryDate,
        qualityStatus: 'GOOD',
        onHandQty: st.qty,
        lockedQty: '0.0000',
        availableQty: st.qty,
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      await db.insert(inventoryTxns).values({
        inventoryId: Number(invRes.insertId),
        warehouseId: wh.id,
        locationId: locId,
        skuId,
        batchNo: st.batchNo,
        bizType: 'INIT',
        bizNo: 'INIT-20261220',
        deltaOnHand: st.qty,
        deltaLocked: '0.0000',
        afterOnHand: st.qty,
        afterLocked: '0.0000',
        afterAvailable: st.qty,
        idempotencyKey: st.key,
        remark: '系统初始化期初库存',
        createdAt: new Date(),
      });
    }

    // 6. Sample draft inbound order
    const [existingIn] = await db
      .select()
      .from(inboundOrders)
      .where(eq(inboundOrders.orderNo, 'IN-DEMO-0001'));
    if (!existingIn) {
      const [inRes] = await db.insert(inboundOrders).values({
        orderNo: 'IN-DEMO-0001',
        warehouseId: wh.id,
        type: 'PURCHASE',
        status: 'DRAFT',
        supplierName: '华东包装供应链',
        remark: '演示待入库采购单，可在界面点击「确认入库」体验实时入账',
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      await db.insert(inboundOrderItems).values([
        {
          orderId: Number(inRes.insertId),
          skuId: skuMap.get('SKU-1003')!,
          locationId: locMap.get('A-02-01')!,
          batchNo: '',
          qualityStatus: 'GOOD',
          plannedQty: '200.0000',
          receivedQty: '0.0000',
        },
      ]);
    }

    console.log('Seed completed successfully.');
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
