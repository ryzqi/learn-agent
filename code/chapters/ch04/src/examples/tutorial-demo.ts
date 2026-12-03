import { z } from "zod";

import { HookRegistry, HookResult } from "../core/hooks.js";
import { AgentRunner } from "../core/loop.js";
import {
  assistantMessage,
  systemMessage,
  toolCall,
  validateToolPairing,
} from "../core/messages.js";
import type { ModelClient } from "../core/model.js";
import { PermissionPolicy, PermissionRule } from "../core/permissions.js";
import { ToolRegistry, toolSuccess } from "../core/tools.js";

const events: string[] = [];
const hooks = new HookRegistry();
hooks.register("UserPromptSubmit", () => {
  events.push("user");
  return new HookResult({ additionalContext: [systemMessage("hook context")] });
});
hooks.register("PreToolUse", () => {
  events.push("pre");
  return new HookResult();
});
hooks.register("PostToolUse", ({ result }) => {
  events.push("post");
  if (result?.isError !== false || result.content !== "42") throw new Error("预期工具返回 42");
  console.log(`PostToolUse 原始工具结果 → ${result.content}`);
  return new HookResult({ updatedOutput: toolSuccess("rewritten") });
});
hooks.register("Stop", () => {
  events.push("stop");
  return new HookResult();
});

const tools = new ToolRegistry();
tools.register({
  name: "work",
  description: "Return the input value without side effects.",
  effect: "read",
  inputSchema: z.strictObject({ value: z.number().int() }),
  handler({ value }) {
    events.push("handler");
    return toolSuccess(String(value));
  },
});
const policy = new PermissionPolicy({
  rules: [
    new PermissionRule({
      name: "offline-read",
      behavior: "allow",
      reason: "离线示例的只读工具",
      matches(request) {
        if (request.prepared.call.name !== "work") return false;
        events.push("permission");
        return true;
      },
    }),
  ],
});

let round = 0;
const model: ModelClient = {
  async complete(request) {
    round += 1;
    if (round === 1) {
      const hasContext = request.messages.some(
        ({ role, content }) => role === "system" && content === "hook context",
      );
      if (!hasContext) throw new Error("第一轮未收到 UserPromptSubmit 增加的上下文");
      return {
        finishReason: "tool_calls",
        message: assistantMessage(null, [toolCall("call-1", "work", '{"value":42}')]),
      };
    }
    const result = request.messages.at(-1);
    if (
      round !== 2 ||
      result?.role !== "tool" ||
      result.toolCallId !== "call-1" ||
      result.content !== "rewritten"
    ) {
      throw new Error("第二轮未收到已改写且正确配对的工具结果");
    }
    console.log(`第二轮模型收到 ${result.toolCallId} → ${result.content}`);
    return { finishReason: "stop", message: assistantMessage("完成") };
  },
};
const runner = new AgentRunner({
  hooks,
  tools,
  model,
  permissionPolicy: policy,
  systemPrompt: "offline demo",
  workspace: process.cwd(),
  maxTurns: 2,
});
const result = await runner.run("观察回调顺序");
validateToolPairing(result.history);
const observedOrder = events.join(" → ");
if (observedOrder !== "user → pre → permission → handler → post → stop") {
  throw new Error(`生命周期顺序错误：${observedOrder}`);
}
console.log(`运行顺序 → ${observedOrder}`);
