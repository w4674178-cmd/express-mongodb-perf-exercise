# 来源与授权说明

- 本题全部代码、种子数据、文档为原创，为本单新写，未复制第三方题库或项目代码。
- 种子数据为程序生成的虚构工单（标题、编号均为合成），不含真实个人或企业数据。
- 依赖均为开源包，版本与各 `package.json` 一致：

| 依赖 | 版本 | 许可证 |
|---|---|---|
| express | ^5.3.0 | MIT |
| mongoose | ^9.13.7 | MIT |
| mongodb（mongoose 传递依赖） | 7.10.1 | Apache-2.0 |
| mongodb-memory-server | ^12.1.0 | MIT |
| mongod 二进制（mongodb-memory-server 运行时下载） | 随包版本 | SSPL（MongoDB 官方，本地测试运行） |

- docker-compose.yml 使用官方 `mongo:7` 镜像，仅作可选本地运行方式。
