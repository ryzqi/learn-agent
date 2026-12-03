# 第 13–16 章技术审阅

本次均为增量更新。原正文、实现拆解、进阶实验和排错保留；新增读者可以先跑的实验导读，并让网页流程、离线命令和 TypeScript 断言观察同一个案例。没有引入新的运行时依赖或迁移现有架构。

| 章节 | 判断与改动 | 为什么保留原实现 |
| --- | --- | --- |
| 13 后台任务 | 补齐完成事件的作业 ID、终态、输出断言，区分工具回执、作业状态和事件。用 [AWS 事务型 Outbox](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html) 说明跨进程可靠投递是额外设计，不把已有进程内通知当作可靠消息队列。 | 本章只证明后台执行、状态记录和事件回流；引入分布式队列会跳过第 14 章的持久调度教学。 |
| 14 Cron 调度 | 用固定时钟把上海当地 09:00 换算成 UTC，并验证提前一秒不触发、重开存储仍可确认待发事件。用 [Kubernetes CronJob](https://kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/) 对照时区、错过触发和幂等要求。 | 保留现有本地快照、周期和 leader 策略；不把外部平台的 Cron 语义直接套到示例。 |
| 15 Mailbox | 增加认领和确认前后的真实文件检查，以及认领后不能从 ready 再领一次的断言。参考 [SQS 可见性超时](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html)，强调确认和重投，以及外部副作用幂等。 | 本地文件队列足以呈现 ready → processing → done，不需要远程代理服务即可验证。 |
| 16 协议审批 | 校验错收件人后仍为 Pending，批准必须写入持久决议；对照 [LangGraph Interrupts](https://docs.langchain.com/oss/javascript/langgraph/interrupts) 的可恢复审批和重放约束。 | 保留计划门与现有工具权限分层；不把跨 teammate 审批冒充为特定框架的人类介入实现。 |
