import { deepEqual, equal } from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { buildAgent } from "../bootstrap.js";
import { assistantMessage, toolCall } from "../core/messages.js";
import type { ModelReply, ModelRequest } from "../core/model.js";
import { P06 } from "../core/profiles.js";

const workspace = await mkdtemp(join(tmpdir(), "agent-course-ch06-"));
try {
  const requests: ModelRequest[] = [];
  const replies: ModelReply[] = [
    {
      message: assistantMessage(null, [
        toolCall("parent-task", "task", '{"description":"核对待验收事项"}'),
      ]),
      finishReason: "tool_calls",
    },
    { message: assistantMessage("子任务结论"), finishReason: "stop" },
    { message: assistantMessage("父任务结论"), finishReason: "stop" },
  ];
  const runner = buildAgent(P06, {
    workspace,
    approvalProvider: {
      async decide() {
        throw new Error("本实验不应提出人工审批");
      },
    },
    auditSink: {
      async record() {},
    },
    model: {
      async complete(request) {
        requests.push(request);
        const reply = replies.shift();
        if (!reply) throw new Error("请求次数超过预设轨迹");
        return reply;
      },
    },
  });
  const run = await runner.run("把项目说明和私有笔记留在父历史中");
  const child = requests[1];
  deepEqual(
    child?.messages.map((message) => message.role),
    ["system", "user"],
  );
  equal(child?.messages.at(-1)?.content, "核对待验收事项");
  equal(
    child?.tools.some((tool) => tool.function.name === "task"),
    false,
  );
  deepEqual(requests[2]?.messages.at(-1), {
    role: "tool",
    toolCallId: "parent-task",
    content: "子任务结论",
  });
  equal(run.finalText, "父任务结论");
  console.log("子请求只带系统提示与独立任务描述，工具列表没有 task");
  console.log("父请求用 parent-task 收到子结论，不接收子会话历史");
} finally {
  await rm(workspace, { recursive: true, force: true });
}
