# 第 1–4 章逐章核对

审查口径：以可运行的章节快照和测试为准；保留原有深入段落、代码示例和排错表，只增补入门路线、实验、正式接口提示和必要的事实校正。以下演示不需要模型密钥；真实模型和 Windows PowerShell 的在线集成验证不属于这些离线实验。

| 章节 | 决定及理由 | 对应代码与核验 |
| --- | --- | --- |
| 01 Agent Loop | 保留现有 Chat Completions 作为兼容教学适配器，保留原数据流。更新接口选型：新项目优先 Responses，调用对应结果的约束不因协议变化而改变。纠正 Node 下限与“离线测试均无需真实 PowerShell”的旧说法。 | [Loop](../code/chapters/ch01/src/core/loop.ts) · [适配器](../code/chapters/ch01/src/adapters/openai-chat.ts) · [轨迹实验](../code/chapters/ch01/tests/ch01-trace.test.ts)：两轮、一次替身工具执行，或拒绝后仍按原调用 ID 回填。 |
| 02 文件工具 | 保留注册表、工作区适配器、Zod 和专用工具。补充“本地严格校验不等于服务端 `strict`”的说明；依然由运行时检查路径与权限。 | [注册表](../code/chapters/ch02/src/core/tools.ts) · [文件动作](../code/chapters/ch02/src/features/builtin-tools.ts) · [实验](../code/chapters/ch02/tests/ch02-files.test.ts)：验证截断预览和找不到原文均不破坏磁盘内容。 |
| 03 权限 | 保留工作区硬边界与拒绝优先、显式审批和审计。澄清这是宿主应用端的教学策略，不是生产沙箱，也不是 Claude Code 所有规则的兼容实现。 | [策略](../code/chapters/ch03/src/core/permissions.ts) · [实验](../code/chapters/ch03/tests/ch03-permissions.test.ts)：核验审批未触发、审计来源、文件确实不存在、下一轮收到同一 ID 的错误。 |
| 04 Hook | 保留四个生命周期与参数重验机制；补充第三方 Hook 字段不兼容的边界。Post 处理回填不能替代 Pre 或权限检查。 | [Hook 契约](../code/chapters/ch04/src/core/hooks.ts) · [运行顺序](../code/chapters/ch04/src/core/loop.ts) · [实验](../code/chapters/ch04/tests/ch04-hooks.test.ts)：断言 Post 收到原始 42，下一轮得到同 ID 的改写结果。 |

## 一手参考

- OpenAI：[Migrate to the Responses API](https://developers.openai.com/api/docs/guides/migrate-to-responses)；[Function calling](https://developers.openai.com/api/docs/guides/function-calling)。
- Anthropic：[Claude Code 权限](https://code.claude.com/docs/en/permissions)；[Claude Code Hooks](https://code.claude.com/docs/en/hooks)。
- 运行环境以仓库 [依赖锁文件](../code/package-lock.json)为准：OpenAI SDK 要求现代 Node，锁定的 Vite 与其他开发依赖进一步约束了可用的小版本。

## 正文复核后的修订

- 第 1 章将正常分支与截断、空结果、轮次用尽分开叙述，合并重复的 Agent 概念小结；修正把观察空间等同于永久记忆的读法。演示现在会检测模型请求中的用户消息和工具定义，核对成功与拒绝的确切结果及实际执行次数。
- 第 2 章区分五轮人读数据示例和模型可以单轮发出多个调用的事实，分别说明参数、文件系统与权限边界。新增可执行案例，打印文件工具的实测结果并读回临时文件。
- 第 3 章把候选规则、合并和人工审批区分为三个阶段。新增工作区内获批与外部目标拒绝的双案例，核验审计来源、回填消息以及有没有实际落盘。
- 第 4 章明确 Post 的执行时机、Stop 仅允许一次额外请求以及异常后副作用不明的重试风险。新增回调轨迹程序，打印实际取到的原始值、改写值与事件顺序。
