# Express + MongoDB 性能优化题（中等）

维修工单系统后端：12 万条工单、200 名技术员、500 台设备。接口功能没问题，
但列表、搜索、统计都慢。任务：在不改变接口契约的前提下优化到验证器通过。

## 目录

- `initial/` 初始 workspace（慢版，能跑）
- `solution/` 参考解（优化版，接口与 initial 完全一致）
- `verifier/verify.js` 零依赖验证脚本（功能 / 回归 / 性能）
- `docker-compose.yml` 可选的真实 MongoDB
- `VERIFICATION.md` 验证记录（真实命令与原始输出）
- `LICENSE-NOTES.md` 来源与授权说明

## 运行

> **首次运行注意**：默认方式用 mongodb-memory-server，第一次启动需联网下载
> mongod 二进制（约 100MB，之后缓存复用）。验收环境若无外网，请用下面
> 方式二（docker-compose）或方式三（已有 MongoDB，设 `MONGODB_URI`），
> 两者都不下载任何东西。


方式一（零外部服务，默认）：不设 `MONGODB_URI` 时自动启动内存 MongoDB
（mongodb-memory-server，首次运行需联网下载 mongod 二进制），自动灌入种子数据（数据目录在工程内 `.mongo-data/`，已 gitignore，删掉可重置）。

```bash
cd initial        # 或 solution
npm install
npm start         # http://localhost:3000
```

方式二（docker-compose 真实 MongoDB，离线可用，需本地已有 mongo:7 镜像）：

```bash
docker compose up -d
cd solution
MONGODB_URI=mongodb://127.0.0.1:27017/tickets npm start
```

方式三（已有 MongoDB 实例，离线）：

```bash
cd solution
MONGODB_URI=mongodb://<host>:27017/tickets npm start
```

`MONGODB_URI`（或旧名 `MONGO_URI`）一设就直连该实例，不启动内存 MongoDB、
不下载二进制。initial 与 solution 都支持，种子数据自动灌入空库。

## 接口契约（两版一致，不许改）

- `GET /health` → `{ ok: true }`
- `GET /tickets?status=&priority=&assigneeId=&q=&page=&pageSize=`
  → `{ items, page, pageSize, total }`，按 `createdAt` 倒序，pageSize 上限 100。
  item 字段：`id, title, status, priority, assigneeId, assigneeName, assetId, assetName, createdAt`
- `GET /tickets/:id` → item 字段 + `description, resolutionHours`；不存在返回 404
- `GET /stats/summary` → `{ total, byStatus, byPriority, avgResolutionHours }`

## 初始版慢在哪

1. 没有任何二级索引：status / assigneeId 过滤 + createdAt 排序全表扫描。
2. 关键词搜索是无锚点大小写不敏感正则，标题全表扫描。
3. 列表富化是 N+1：每条工单串行查一次技术员、一次设备（100 条 = 200 次查询）。
4. 列表加载完整文档（含 description、history），用完就扔。
5. 统计接口把 12 万条完整文档全拉进内存用 JS 聚合，每次请求都重算，无缓存。

## 参考解怎么修

1. 按查询形状建索引：`{status:1, createdAt:-1}`、`{assigneeId:1, createdAt:-1}`、keywords 关键词索引。
2. 关键词走预拆的 `keywords` 字段索引（整词匹配），不再正则扫描。
3. 富化批量化：收集 id 后两次 `$in` 查询，整页共 2 次。
4. 列表投影排除 description / history，只取需要的字段。
5. 统计用 MongoDB 聚合管道 + 30 秒进程内缓存。

不同写法同样可以过验证器（例如游标分页、覆盖索引、Redis 缓存、预聚合表），
只要接口契约不变、性能达标。只加缓存糊弄重复请求过不了：性能检查用不同页。

## 验证

```bash
node verifier/verify.js initial    # 期望 RESULT: FAIL（性能项不过）
node verifier/verify.js solution   # 期望 RESULT: PASS
```

验证器自己启动被测后端（内存 MongoDB + 确定性种子数据），查功能正确性、
响应形状回归、以及四项性能中位延迟。阈值与两版实测都有数倍余量。

## 实测结果（2026-12-28，Node v24.22.1 / Linux x86_64）

`node verifier/verify.js <initial|solution>` 两遍实测中位延迟，
原始输出见 [VERIFICATION.md](VERIFICATION.md)（下表为两遍数值）：

| 检查 | 阈值 | initial 实测 | solution 实测 |
|---|---|---|---|
| status 过滤 `pageSize=100` | < 80ms | 223ms / 232ms | 7ms / 8ms |
| 关键词搜索 `pageSize=100` | < 80ms | 225ms / 229ms | 9ms / 8ms |
| assignee 过滤 `pageSize=100` | < 80ms | 185ms / 185ms | 7ms / 6ms |
| `GET /stats/summary` | < 200ms | 12935ms / 11846ms | 1ms / 1ms |

initial：15 项功能/回归全过，性能 4 项 FAIL（退出码 1）。
solution：19 项全 PASS（退出码 0），两遍一致。`MONGODB_URI` 直连
已有 MongoDB 的离线路径也已实测（健康检查通过、工单总数 120000）；
`docker-compose.yml` 只做了 YAML 语法校验，本机无 Docker，未做
端到端实测。
