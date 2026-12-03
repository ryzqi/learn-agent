# 第 17–20 章增量审阅

基线是原详细正文，浏览器分步图与入门命令是新入口，不替代原有工程分析。下表的“保留”指不删原节、正文代码块或深入实验；版本限定与准确性修正除外。

| 章 | 为什么保留原实现与长文 | 本次更新与可验证证据 |
| --- | --- | --- |
| 17 · SQLite 任务认领 | 租约、条件更新、令牌重放防护和工作窃取的细节仍有教学价值。 | 新导读区分 SQLite 写事务与 `sql.js` 快照的文件锁；补上 Bob 接手后能完成、过期旧 token 不改变认领的断言。见[任务存储](../code/chapters/ch17/src/adapters/task-sqlite.ts)、[入门实验](../code/chapters/ch17/tests/ch17-task-sqlite.test.ts)、[SQLite 事务文档](https://www.sqlite.org/lang_transaction.html)。此单测不验证跨进程竞争或外部副作用幂等。 |
| 18 · Git Worktree 隔离 | 预留、认领路由、保留产物和清理判断应连起来学，不能只保留步骤图。 | 新导读用“同一轮先认领先写”解释目录重算的时机，补上两个调用的结果仍按 ID 配对。区分薄实验的目录替身与完整正文的真实 Git 环节。见[工具循环实验](../code/chapters/ch18/tests/ch18-loop-workspace.test.ts)、[真实 Worktree 实现](../code/chapters/ch18/src/features/worktrees.ts)、[Git 手册](https://git-scm.com/docs/git-worktree)。 |
| 19 · MCP 动态工具池 | 本地 allowlist、发布前校验、原子注册和按轮快照仍有效；保留原 stdio 实现与故障排查。 | 新导读明确仓库 SDK `1.32.2`（声明的最高协议版本为 `2025-11-25`）与当前 `2026-07-28` 无状态核心不同，避免把旧握手讲成当前的普遍要求。补查过早调用的 `unknown_tool`、后续调用的真实结果、回填 ID。见 [lockfile](../code/package-lock.json)、[stdio 适配器](../code/chapters/ch19/src/adapters/mcp-client.ts)、[快照实验](../code/chapters/ch19/tests/ch19-registry.test.ts)、[新版官方发布说明](https://blog.modelcontextprotocol.io/posts/2026-07-28/)。升级了现有 1.x SDK 的安全依赖；未实现新版 HTTP 传输。 |
| 20 · 完整 Harness | 组合根、共享资源身份、请求/事件顺序和关闭职责都靠原长文与集成测试说明。 | 新导读把两次主请求、权限拒绝和关闭串成一例；测试再关一次验证不会重复释放资源。见[整合测试](../code/chapters/ch20/tests/ch20-full-harness.test.ts)、[组合根](../code/chapters/ch20/src/bootstrap.ts)、[OpenAI 评测实践](https://developers.openai.com/api/docs/guides/evaluation-best-practices)。该离线样例不替代真实模型或远程 MCP 联调。 |

## 正文与运行时代码的第二轮复核

- 第 17 章重写开场与组合根排障，保留事务、数据结构与完整 11 个实验。新增可执行 SQLite 演示：假时钟到期、Bob 接手、旧 token 被拒，实际 store 记录完成状态。读者从自己的克隆路径构造命令；经典探测脚本仍可逐项运行。
- 第 18 章把所有权、目录解析和清理证据拆开讲。独立演示创建真实的 **临时** Git 仓库和两个 Worktree，分别写同名文件；现有工具回合测试继续验证同轮目录重解析与 ID 回填。未改变真实项目的 Git 配置或工具权限。
- 第 19 章加入 32 页发现上限，保留重复游标检查；传输层验证完整清单后才返回，超限不发布部分目录。第 20 章沿用同一适配器实现。两个快照分别验证普通分页、恰好达到上限和拒绝不收敛的目录。新版 MCP 协议说明仍与锁定 SDK 的旧 stdio 行为分开；未迁移远端 HTTP。
- 第 20 章恢复 P19 的 MCP external 审批规则。真实 P20 组合根用替身验证拒绝连接没有启动 transport、拒绝外部工具没有调用 handler、批准后各动作只执行一次。关闭也不再回到可接活状态：首次释放继续尝试其他资源，重试只补失败项；活动回合不能并发拆资源。文中的错误输出和探测脚本同步当前行为。
- 四章仍使用原详细章节的结构，删掉的是重复的三句话小结，不删故障原因、原实验或深入分析。
