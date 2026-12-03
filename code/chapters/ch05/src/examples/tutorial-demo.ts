import { deepEqual, equal } from "node:assert/strict";

import { toolCall } from "../core/messages.js";
import { ToolRegistry } from "../core/tools.js";
import { TODO_STALE_REMINDER, TodoTracker } from "../features/todos.js";

const tracker = new TodoTracker();
const tools = new ToolRegistry();
tools.register(tracker.toolDefinition);
const snapshot = [
  { content: "编写测试", status: "in_progress" },
  { content: "发布", status: "pending" },
];
const submit = (id: string, todos: unknown) =>
  tools.invoke(tools.prepare(toolCall(id, "todo_write", JSON.stringify({ todos }))), {
    workspace: process.cwd(),
    identity: "offline-demo",
  });

const first = await submit("todo-1", snapshot);
equal(first.isError, false);
const previous = tracker.todos;
const rejected = await submit("todo-2", [{ content: "   ", status: "completed" }]);
equal(rejected.errorCode, "invalid_arguments");
equal(tracker.todos, previous);

const reminded = [1, 2, 3].map(() => {
  tracker.recordToolRound(["read_file"]);
  return tracker.beforeModel().map((message) => message.content);
});
deepEqual(reminded, [[], [], [TODO_STALE_REMINDER]]);
deepEqual(tracker.beforeModel(), []);
console.log("提交两项 → 无效提交被拒绝，旧计划仍有两项");
console.log("连续三轮未提交计划 → 下一次请求收到一次提醒");
