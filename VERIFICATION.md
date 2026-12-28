# 验证记录

环境：Node v24.22.1 / npm 10.9.4 / Linux x86_64，2026-12-28 实测。
依赖：express 5.3.0、mongoose 9.13.7、mongodb-memory-server 12.1.0（mongod 8.3.16）。

模拟验收人新克隆：清掉两边 `node_modules/` 与 `.mongo-data/` 后
`npm install`（两边各 added 120 packages），再跑验证器两遍，原始输出如下。

命令：`node verifier/verify.js initial` 与 `node verifier/verify.js solution`

## 第一遍原始输出

```
=== ROUND1 initial ===
target: initial (initial/src/server.js)
[PASS] backend starts and /health responds — tickets backend listening on http://localhost:20696
[PASS] GET /tickets default page: 20 items, total 120000 — items=20 total=120000
[PASS] pagination: page 2 disjoint from page 1, total stable
[PASS] list sorted by createdAt descending
[PASS] filter status=open: total 30000, all items match — total=30000
[PASS] filter priority=urgent: total 30000, all items match — total=30000
[PASS] filter assigneeId=7: total 600, all items match — total=600
[PASS] keyword search q=pump matches titles — total=15000
[PASS] keyword + status filter combined — total=15000
[PASS] GET /tickets/1 detail correct — {"id":1,"title":"motor inspection due on line 2","status":"in_progress"}
[PASS] GET /tickets/999999 returns 404 — status=404
[PASS] GET /stats/summary totals consistent — total=120000 avgResolutionHours=37.5
[PASS] regression: ticket item field set unchanged — assetId,assetName,assigneeId,assigneeName,createdAt,id,priority,status,title
[PASS] regression: page envelope field set unchanged — items,page,pageSize,total
[PASS] regression: stats field set unchanged — avgResolutionHours,byPriority,byStatus,total
[FAIL] performance: status filter pageSize=100 median latency < 80ms (index + batch enrichment) — median=223ms samples=234/235/196/199/223
[FAIL] performance: keyword search pageSize=100 median latency < 80ms (keyword index, no regex scan) — median=225ms samples=273/238/221/220/225
[FAIL] performance: assignee filter pageSize=100 median latency < 80ms — median=185ms samples=185/198/166/185/200
[FAIL] performance: stats summary median latency < 200ms (aggregation/cache, no full load) — median=12935ms samples=12871/13386/12935

15 passed, 4 failed
RESULT: FAIL
exit=1
=== ROUND1 solution ===
target: solution (solution/src/server.js)
[PASS] backend starts and /health responds — tickets backend listening on http://localhost:33642
[PASS] GET /tickets default page: 20 items, total 120000 — items=20 total=120000
[PASS] pagination: page 2 disjoint from page 1, total stable
[PASS] list sorted by createdAt descending
[PASS] filter status=open: total 30000, all items match — total=30000
[PASS] filter priority=urgent: total 30000, all items match — total=30000
[PASS] filter assigneeId=7: total 600, all items match — total=600
[PASS] keyword search q=pump matches titles — total=15000
[PASS] keyword + status filter combined — total=15000
[PASS] GET /tickets/1 detail correct — {"id":1,"title":"motor inspection due on line 2","status":"in_progress"}
[PASS] GET /tickets/999999 returns 404 — status=404
[PASS] GET /stats/summary totals consistent — total=120000 avgResolutionHours=37.5
[PASS] regression: ticket item field set unchanged — assetId,assetName,assigneeId,assigneeName,createdAt,id,priority,status,title
[PASS] regression: page envelope field set unchanged — items,page,pageSize,total
[PASS] regression: stats field set unchanged — avgResolutionHours,byPriority,byStatus,total
[PASS] performance: status filter pageSize=100 median latency < 80ms (index + batch enrichment) — median=7ms samples=7/6/6/42/9
[PASS] performance: keyword search pageSize=100 median latency < 80ms (keyword index, no regex scan) — median=9ms samples=8/9/8/10/9
[PASS] performance: assignee filter pageSize=100 median latency < 80ms — median=7ms samples=7/37/7/7/7
[PASS] performance: stats summary median latency < 200ms (aggregation/cache, no full load) — median=1ms samples=1/2/1

19 passed, 0 failed
RESULT: PASS
exit=0
```

## 第二遍原始输出

```
=== ROUND2 initial ===
target: initial (initial/src/server.js)
[PASS] backend starts and /health responds — tickets backend listening on http://localhost:39294
[PASS] GET /tickets default page: 20 items, total 120000 — items=20 total=120000
[PASS] pagination: page 2 disjoint from page 1, total stable
[PASS] list sorted by createdAt descending
[PASS] filter status=open: total 30000, all items match — total=30000
[PASS] filter priority=urgent: total 30000, all items match — total=30000
[PASS] filter assigneeId=7: total 600, all items match — total=600
[PASS] keyword search q=pump matches titles — total=15000
[PASS] keyword + status filter combined — total=15000
[PASS] GET /tickets/1 detail correct — {"id":1,"title":"motor inspection due on line 2","status":"in_progress"}
[PASS] GET /tickets/999999 returns 404 — status=404
[PASS] GET /stats/summary totals consistent — total=120000 avgResolutionHours=37.5
[PASS] regression: ticket item field set unchanged — assetId,assetName,assigneeId,assigneeName,createdAt,id,priority,status,title
[PASS] regression: page envelope field set unchanged — items,page,pageSize,total
[PASS] regression: stats field set unchanged — avgResolutionHours,byPriority,byStatus,total
[FAIL] performance: status filter pageSize=100 median latency < 80ms (index + batch enrichment) — median=232ms samples=255/260/232/210/218
[FAIL] performance: keyword search pageSize=100 median latency < 80ms (keyword index, no regex scan) — median=229ms samples=257/217/216/248/229
[FAIL] performance: assignee filter pageSize=100 median latency < 80ms — median=185ms samples=173/178/185/277/191
[FAIL] performance: stats summary median latency < 200ms (aggregation/cache, no full load) — median=11846ms samples=12524/11846/11318

15 passed, 4 failed
RESULT: FAIL
exit=1
=== ROUND2 solution ===
target: solution (solution/src/server.js)
[PASS] backend starts and /health responds — tickets backend listening on http://localhost:24234
[PASS] GET /tickets default page: 20 items, total 120000 — items=20 total=120000
[PASS] pagination: page 2 disjoint from page 1, total stable
[PASS] list sorted by createdAt descending
[PASS] filter status=open: total 30000, all items match — total=30000
[PASS] filter priority=urgent: total 30000, all items match — total=30000
[PASS] filter assigneeId=7: total 600, all items match — total=600
[PASS] keyword search q=pump matches titles — total=15000
[PASS] keyword + status filter combined — total=15000
[PASS] GET /tickets/1 detail correct — {"id":1,"title":"motor inspection due on line 2","status":"in_progress"}
[PASS] GET /tickets/999999 returns 404 — status=404
[PASS] GET /stats/summary totals consistent — total=120000 avgResolutionHours=37.5
[PASS] regression: ticket item field set unchanged — assetId,assetName,assigneeId,assigneeName,createdAt,id,priority,status,title
[PASS] regression: page envelope field set unchanged — items,page,pageSize,total
[PASS] regression: stats field set unchanged — avgResolutionHours,byPriority,byStatus,total
[PASS] performance: status filter pageSize=100 median latency < 80ms (index + batch enrichment) — median=8ms samples=9/46/8/7/8
[PASS] performance: keyword search pageSize=100 median latency < 80ms (keyword index, no regex scan) — median=8ms samples=10/7/8/9/7
[PASS] performance: assignee filter pageSize=100 median latency < 80ms — median=6ms samples=5/32/6/6/5
[PASS] performance: stats summary median latency < 200ms (aggregation/cache, no full load) — median=1ms samples=1/3/1

19 passed, 0 failed
RESULT: PASS
exit=0
```

## MONGODB_URI 直连路径实测

用一个独立启动的 MongoDB 实例的 URI 模拟已有 MongoDB（离线备选路径），
以 `MONGODB_URI=mongodb://127.0.0.1:<port>/tickets` 启动 solution，
不走内存实例、不下载二进制：

```
external-style MONGODB_URI: mongodb://127.0.0.1:46097/tickets
health ok, tickets total = 120000 items = 2
boot log: tickets backend listening on http://localhost:31999
exit=0
```

## docker-compose.yml

语法与配置已本地校验（YAML 解析通过；端口 27017、环境变量名
`MONGODB_URI` 与代码一致）。本机无 Docker，未做端到端实测；
默认内存实例路径与 `MONGODB_URI` 直连路径均已实测，compose 只是可选方式。
