# WMS 仓库管理系统

基于 **TypeScript Monorepo** 的仓库管理系统（MVP → 可用版），前后端与数据层同仓管理，已对接本地 Docker **MySQL 8.0**。

## 技术栈

- **工程结构**：npm workspaces Monorepo
- **共享层 (`packages/shared`)**：枚举、中文标签、Zod 校验 Schema、`decimal.js` 精度工具
- **数据层 (`packages/db`)**：Drizzle ORM + `mysql2` + MySQL 8.0（账本式库存流水、唯一维度索引、行锁防超卖）
- **后端 (`apps/api`)**：NestJS + Fastify + Swagger（`/docs`），JWT 登录 + 角色权限守卫
- **前端 (`apps/web`)**：React 18 + Vite + Ant Design 5 + TanStack Query + React Router
- **测试**：Vitest 单元测试 + GitHub Actions CI（类型检查、单测、构建）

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

## 安全说明

- **JWT_SECRET 必填**：未配置或长度不足 16 位时 API 直接启动失败，不再使用兜底密钥
- **令牌即时失效**：每次请求回查账号状态，账号被停用或角色变更立即生效，无需等令牌过期
- **登录限流**：同一用户名 10 分钟内连续失败 5 次，锁定 10 分钟（返回 429）
- **密码策略**：至少 8 位且同时包含字母与数字；登录后可在右上角「修改密码」自助修改
- **CORS 白名单**：仅允许 `.env` 中 `CORS_ORIGIN`（支持逗号分隔多个来源）列出的地址

## 数据库迁移

开发阶段可用 `npm run db:push` 快速比对结构；需要版本化与可回放时使用迁移文件：

```bash
npm run db:generate   # 依据 schema 生成 SQL 到 packages/db/drizzle
npm run db:migrate    # 在目标库按顺序执行迁移
```

`packages/db/drizzle/0000_init.sql` 为初始结构基线，已验证可在空库完整重建全部业务表。

## 列表接口分页

所有列表接口统一支持 `page` / `pageSize` 查询参数（`pageSize` 上限 200，默认 20），统一返回：

```json
{ "items": [], "total": 0, "page": 1, "pageSize": 20 }
```

## 前端路由

使用 `react-router-dom`，页面与路径一一对应，支持直接访问与刷新：

| 路径 | 页面 | 可见角色 |
| --- | --- | --- |
| `/login` | 登录页 | 未登录 |
| `/dashboard` | 工作台总览 | 全部角色 |
| `/inbound` | 入库管理 | 全部角色 |
| `/outbound` | 出库管理 | 全部角色 |
| `/inventory` | 实时库存与移库 | 全部角色 |
| `/stocktake` | 库存流水与盘点 | 全部角色 |
| `/master` | 基础资料 | 全部角色（写操作仅 `ADMIN`） |
| `/users` | 账号与角色权限 | 仅 `ADMIN` |

未登录访问任意业务路由会重定向到 `/login`，无权限访问 `/users` 会回到 `/dashboard`，未知路径统一兜底跳转。

## CSV 导出

- `GET /api/inventory/export`：按 `keyword` / `warehouseId` / `skuId` 筛选导出实时库存
- `GET /api/inventory/txns/export`：按 `bizNo` / `skuId` 筛选导出库存流水
- 单次导出上限 5000 行，CSV 带 UTF-8 BOM，Excel 打开中文不乱码
- 前端在「实时库存」与「盘点与流水 → 库存流水账本」页面提供「导出 CSV」按钮

## 单元测试

使用 Vitest，覆盖数量精度工具、分页参数、密码哈希校验与 JWT 签发/校验：

```bash
npm test          # 单次运行
npm run test:watch
```

## Docker 部署

```bash
cp .env.example .env          # 至少配置 JWT_SECRET（生产请用随机长字符串）
docker compose up -d --build  # 启动 mysql + api + web
```

- `mysql`：MySQL 8.0，数据持久化到 `wms-mysql-data` 卷
- `init`：一次性执行迁移与演示数据初始化，成功后 `api` 才启动
- `api`：`node:20-alpine` 多阶段构建，暴露 `3000`（Swagger `/docs`）
- `web`：nginx 托管静态资源并反向代理 `/api`，访问 `http://localhost:8080`

> 若拉取基础镜像超时，可在 Docker Desktop → Settings → Docker Engine 的 `registry-mirrors` 中配置加速器（例如 `https://docker.m.daocloud.io`）后重启 Docker。

## 常用命令

```bash
# 1. 安装依赖
npm install

# 2. 构建共享包
npm run build:packages

# 3. 推送 MySQL 表结构 & 初始化演示数据（含演示账号）
#    已有版本化迁移时：npm run db:migrate
npm run db:push
npm run db:seed

# 4. 启动后端 (http://127.0.0.1:3000/api，Swagger: /docs)
npm run dev:api

# 5. 新开终端启动前端 (http://localhost:5173)
npm run dev:web

# 6. 运行单元测试
npm test
```

前端通过 Vite 代理把 `/api` 转发到后端 `127.0.0.1:3000`，登录后请求自动携带 `Authorization: Bearer <token>`。
