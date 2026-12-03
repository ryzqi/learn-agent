# 第 5–8 章逐章复审

判断口径：本仓库实现与离线测试定义教程实际行为；外部官方资料只用于说明当下做法和本章边界。四章均保留原有章节、源码示例、实验与排障段落，新增导读没有替代正文。

| 章 | 结论 | 依据与更新范围 |
| --- | --- | --- |
| 05 会话计划 | 保留运行时；补充入门路线及验证 | 结构化 TODO 依然适用，[Deep Agents 概览](https://docs.langchain.com/oss/javascript/deepagents/overview)也将规划作为能力。此处仍是会话内全量快照，不负责调度、恢复或依赖。加强测试，直接断言下一轮模型收到裁剪首尾空白后的完整计划，审批记录仍为空。 |
| 06 子 Agent | 保留运行时；补充委派的权限边界 | [Deep Agents 子 Agent](https://docs.langchain.com/oss/javascript/deepagents/subagents)说明子上下文隔离的用途；它并不等同于文件系统权限隔离。新增父会话恢复请求断言，只接收子结论和父调用编号，不携带子写调用。原工作区及审批测试仍在。 |
| 07 Skill | 保留运行时；介绍渐进式披露与实现范围 | [Agent Skills 规范](https://agentskills.io/specification)的元数据、指令、附加资源分级符合现有入门设计。本章只实现目录与按名称加载，不冒充支持完整的脚本、资源及安装生态。测试检查加载后同一工具结果进入下一轮请求。 |
| 08 上下文压缩 | 保留运行时；修正编码估算措辞 | [OpenAI Compaction](https://developers.openai.com/api/docs/guides/compaction)属于 Responses API 的独立能力，本章仍演示应用侧落盘与请求视图，二者不是同一机制。改正“中文一律占三字节”的概括，并以 [Unicode 编码 FAQ](https://www.unicode.org/faq/utf_bom.html)为依据：本例「甲」占三字节，通用 UTF-8 每码点占 1–4 字节。测试另核对替换后的消息确实更小、原调用编号不变。 |

网页图示沿用与上述离线实验对应的 05–08 章数据。每章目录导读链接到同一 TypeScript 测试及实现。离线实验使用固定模型回复，不验证真实模型服务或 Windows PowerShell 运行。

## 正文润色和可运行轨迹

- 05：压缩注意力背景，明确请求提示、计划事实和验收证据的区别；澄清 in_progress 条目数与无效调用计数。新增实跑 ToolRegistry / TodoTracker 的成功、拒绝、提醒轨迹。
- 06：将“自包含”落到目标、证据与结果格式，消除子会话只回结论就没有副作用的歧义。新增固定模型脚本驱动真实 AgentRunner 的父子请求路径，保留写入审批的原回归。
- 07：按 [Agent Skills 规范](https://agentskills.io/specification)区分 description 的规范要求与推荐写法；收紧「不读正文」和缓存命中的说法。新增临时 Skill 文件的实际扫描和载入轨迹。
- 08：把窗口预算和任务表现分开，用 [OpenAI Prompt Caching](https://developers.openai.com/api/docs/guides/prompt-caching)厘清精确前缀与实际命中。新增同一批次的两种阈值输出，用真实管理器验证只有超限项落盘，并读回原文。

这些轨迹属于配套教学程序，并不变更 05–20 的累计运行时策略。
