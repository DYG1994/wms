# WMS 仓库管理系统

基于 **TypeScript Monorepo** 的仓库管理系统（MVP），已对接本地 Docker **MySQL 8.0**。

## 技术栈

- **工程结构**：npm workspaces Monorepo
- **共享层 (`packages/shared`)**：枚举、中文标签、Zod 校验 Schema、`decimal.js` 精度工具
- **数据层 (`packages/db`)**：Drizzle ORM + `mysql2` + MySQL 8.0（账本式库存流水、唯一维度索引、行锁防超卖）
- **后端 (`apps/api`)**：NestJS + Fastify + Swagger（`/docs`）
- **前端 (`apps/web`)**：React 18 + Vite + Ant Design 5 + TanStack Query

## 核心功能

- **基础资料**：仓库、库区、库位、商品 SKU（支持批次管理与安全库存）
- **入库管理**：创建入库单、确认上架（事务写入库存与 `INBOUND` 流水、幂等防重）
- **出库管理**：创建出库单、FEFO/FIFO 锁库分配（`FOR UPDATE` 行锁）、确认出库、取消自动解锁
- **实时库存与移库**：多条件查询、库位间原子移库（写 `MOVE_OUT` / `MOVE_IN` 流水）
- **盘点与流水**：盘点单差异过账（写 `ADJUST` 流水）、不可变库存流水账本查询
- **工作台**：在库/可用/锁定统计、低库存预警、近期流水

## 常用命令

```bash
# 1. 安装依赖
npm install

# 2. 构建共享包
npm run build:packages

# 3. 推送 MySQL 表结构 & 初始化演示数据
npm run db:push
npm run db:seed

# 4. 启动后端 (http://127.0.0.1:3000/api，Swagger: /docs)
npm run dev:api

# 5. 新开终端启动前端 (http://localhost:5173)
npm run dev:web
```
