# 第 09–12 章复核记录

以 `f38a912` 恢复的完整教程为基线。在保留目录、进阶实验、排查与详细论证的前提下修订正文；去掉实际重复和误导说法，新增四个可独立执行的 TypeScript 示例。四章沿用同一个离线入口，从 `code/` 运行 `npm run demo -- NN`。网页沿用相应的分步动画，动画讲的是同一个可测试场景，不连接模型或生产数据。

| 章节 | 仍然成立，原样保留 | 本次增加或澄清 | 为什么不替换实现 |
| --- | --- | --- | --- |
| 09 文件记忆 | 清单是权威来源；选取与提取在回合边界进行；保留记录预算、整理提交/失败与磁盘回滚细节。 | 实验预置相关和不相关两条记录，验证选择器不见正文、主请求只收到相关正文、正式历史不被污染；说明本地项目作用域不同于生产多租户命名空间。 | 现有文件实现足以教学，也更容易观察提交顺序；生产命名空间与访问控制需要独立的身份和存储契约，不应在本章静默改变。 |
| 10 动态上下文 | Provider/Renderer/Loop 分工、稳定 section 顺序、输入校验、实例缓存和隔离。 | 验证 Skill 只出简介、未知工具的错误带同一 ID 回填、两个主请求的系统消息一致；区分本地渲染复用与供应商 token 缓存。 | 服务端前缀命中取决于模型、请求和供应商，不应为了示例引入面向特定厂商的缓存结构或声称实测命中。 |
| 11 API 恢复 | 截断、输入过长、限流和过载的可控分支；保留故障注入、退避、取消与总时限。 | 验证输出预算提高时重发的是同一套消息和工具；第一次残缺回复不进下一请求或正式历史。守住 429 的额度耗尽分支：识别结构化 `insufficient_quota`，保留原错误，不重试、不切换；529 仍按厂商/端点语义。 | 只收紧明确不可重试的分支，不扩张 500/503 等未知错误的重试。相同防线延续到第 12–20 章，保留回合预算和副作用边界。 |
| 12 任务 DAG | 全图校验与锁、JSON 持久化、三个状态、所有者检查、防止早领与重建。 | 演示 schema 完成只让接口和文档从阻塞变为可认领；重建状态后测试仍阻塞，完成接口才解锁。解释就绪仍是 pending，owner 不是租约。 | JSON 适合展示单工作区状态边界；跨进程的租约、过期认领和原子认领由后续第 17 章单独引入。 |

## 上游资料与用途

- [LangGraph：Add memory](https://docs.langchain.com/oss/javascript/langgraph/add-memory)：区分单线程状态和长期存储，使用用户作用域的命名空间。
- [OpenAI：Prompt Caching](https://developers.openai.com/api/docs/guides/prompt-caching)：供应商侧前缀匹配与缓存 token 统计，不等同于返回一个已有字符串。
- [OpenAI：限流](https://developers.openai.com/api/docs/guides/rate-limits) · [OpenAI：错误码](https://developers.openai.com/api/docs/guides/error-codes) · [Anthropic：API 错误](https://platform.claude.com/docs/en/api/errors) · [AWS：超时、退避与抖动](https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/)：区分服务故障、可重试性与业务副作用。
- [GitHub Actions：作业依赖](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#jobsjob_idneeds)：示例化前置成功条件；其失败/跳过语义不是本仓库状态机的规范。

## 验证方法

- 通过 `npm run demo -- 09` 至 `npm run demo -- 12` 分别运行网页配置绑定的定向实验。
- 另运行四个完整测试文件：`ch09-memory.test.ts`、`ch10-prompt.test.ts`、`ch11-recovery.test.ts`、`ch12-tasks.test.ts`。还验证第 11、20 章的适配器分类，以及第 11 章示例中额度耗尽只发一次请求。
- 本组离线演示未连接实际模型或启动真实 Bash，未声称在线供应商缓存命中、外部故障恢复或任务吞吐达标。
