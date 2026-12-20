# WMS 仓库管理系统

基于 **TypeScript Monorepo** 的仓库管理系统（MVP → 可用版），前后端与数据层同仓管理，已对接本地 Docker **MySQL 8.0**。

## 技术栈

- **工程结构**：npm workspaces Monorepo
- **共享层 (`packages/shared`)**：枚举、中文标签、Zod 校验 Schema、`decimal.js` 精度工具
- **数据层 (`packages/db`)**：Drizzle ORM + `mysql2` + MySQL 8.0（账本式库存流水、唯一维度索引、行锁防超卖）
- **后端 (`apps/api`)**：NestJS + Fastify + Swagger（`/docs`），JWT 登录 + 角色权限守卫
- **前端 (`apps/web`)**：React 18 + Vite + Ant Design 5 + TanStack Query

## 核心功能

- **基础资料**：仓库、库区、库位、商品 SKU（支持批次管理与安全库存）
- **入库管理**：创建入库单、确认上架（事务写入库存与 `INBOUND` 流水、幂等防重）
- **出库管理**：创建出库单、FEFO/FIFO 锁库分配（`FOR UPDATE` 行锁）、确认出库、取消自动解锁
- **实时库存与移库**：多条件查询、库位间原子移库（写 `MOVE_OUT` / `MOVE_IN` 流水）
- **盘点与流水**：盘点单差异过账（写 `ADJUST` 流水）、不可变库存流水账本查询
- **工作台**：在库/可用/锁定统计、低库存预警、近期流水
- **登录与权限**：JWT 登录、12 小时会话、全局鉴权守卫、前端登录页与 401 自动退出，账号管理支持新建账号、改角色、停用、重置密码

## 角色权限

| 操作 | 系统管理员 `ADMIN` | 仓库主管 `MANAGER` | 仓库操作员 `OPERATOR` |
| --- | --- | --- | --- |
| 查看工作台 / 库存 / 单据 / 流水 | ✅ | ✅ | ✅ |
| 新建入库单 / 出库单 | ✅ | ✅ | ❌ |
| 确认入库、锁库、确认出库、取消 | ✅ | ✅ | ✅ |
| 移库 | ✅ | ✅ | ✅ |
| 新建盘点单、盘点过账 | ✅ | ✅ | ❌ |
| 基础资料新增（仓库 / 库区 / 库位 / SKU） | ✅ | ❌ | ❌ |
| 账号管理（新建 / 改角色 / 停用 / 重置密码） | ✅ | ❌ | ❌ |

权限由后端 `@Roles()` + 全局 `RolesGuard` 强制校验（越权返回 403），前端按同一矩阵显隐菜单与按钮。

## 默认演示账号

| 账号 | 密码 | 角色 |
| --- | --- | --- |
| `admin` | `admin123` | 系统管理员 |
| `manager` | `manager123` | 仓库主管 |
| `operator` | `operator123` | 仓库操作员 |

> 由 `npm run db:seed` 幂等创建。生产环境请务必修改默认密码，并将 `.env` 中的 `JWT_SECRET` 替换为随机值。

## 常用命令

```bash
# 1. 安装依赖
npm install

# 2. 构建共享包
npm run build:packages

# 3. 推送 MySQL 表结构 & 初始化演示数据（含演示账号）
npm run db:push
npm run db:seed

# 4. 启动后端 (http://127.0.0.1:3000/api，Swagger: /docs)
npm run dev:api

# 5. 新开终端启动前端 (http://localhost:5173)
npm run dev:web
```

前端通过 Vite 代理把 `/api` 转发到后端 `127.0.0.1:3000`，登录后请求自动携带 `Authorization: Bearer <token>`。
