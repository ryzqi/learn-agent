# 第 17–20 章增量审阅

基线是原详细正文，浏览器分步图与入门命令是新入口，不替代原有工程分析。下表的“保留”指不删原节、正文代码块或深入实验；版本限定与准确性修正除外。

| 章 | 为什么保留原实现与长文 | 本次更新与可验证证据 |
| --- | --- | --- |
| 17 · SQLite 任务认领 | 租约、条件更新、令牌重放防护和工作窃取的细节仍有教学价值。 | 新导读区分 SQLite 写事务与 `sql.js` 快照的文件锁；补上 Bob 接手后能完成、过期旧 token 不改变认领的断言。见[任务存储](../code/chapters/ch17/src/adapters/task-sqlite.ts)、[入门实验](../code/chapters/ch17/tests/ch17-task-sqlite.test.ts)、[SQLite 事务文档](https://www.sqlite.org/lang_transaction.html)。此单测不验证跨进程竞争或外部副作用幂等。 |
| 18 · Git Worktree 隔离 | 预留、认领路由、保留产物和清理判断应连起来学，不能只保留步骤图。 | 新导读用“同一轮先认领先写”解释目录重算的时机，补上两个调用的结果仍按 ID 配对。区分薄实验的目录替身与完整正文的真实 Git 环节。见[工具循环实验](../code/chapters/ch18/tests/ch18-loop-workspace.test.ts)、[真实 Worktree 实现](../code/chapters/ch18/src/features/worktrees.ts)、[Git 手册](https://git-scm.com/docs/git-worktree)。 |
| 19 · MCP 动态工具池 | 本地 allowlist、发布前校验、原子注册和按轮快照仍有效；保留原 stdio 实现与故障排查。 | 新导读明确仓库 SDK `1.30.0`（声明的最高协议版本为 `2025-11-25`）与当前 `2026-07-28` 无状态核心不同，避免把旧握手讲成当前的普遍要求。补查过早调用的 `unknown_tool`、后续调用的真实结果、回填 ID。见 [lockfile](../code/package-lock.json)、[stdio 适配器](../code/chapters/ch19/src/adapters/mcp-client.ts)、[快照实验](../code/chapters/ch19/tests/ch19-registry.test.ts)、[新版官方发布说明](https://blog.modelcontextprotocol.io/posts/2026-07-28/)。未替换 MCP SDK 或实现新版 HTTP 传输。 |
| 20 · 完整 Harness | 组合根、共享资源身份、请求/事件顺序和关闭职责都靠原长文与集成测试说明。 | 新导读把两次主请求、权限拒绝和关闭串成一例；测试再关一次验证不会重复释放资源。见[整合测试](../code/chapters/ch20/tests/ch20-full-harness.test.ts)、[组合根](../code/chapters/ch20/src/bootstrap.ts)、[OpenAI 评测实践](https://developers.openai.com/api/docs/guides/evaluation-best-practices)。该离线样例不替代真实模型或远程 MCP 联调。 |
