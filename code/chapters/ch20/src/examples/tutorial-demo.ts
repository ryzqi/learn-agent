import assert from "node:assert/strict";

import { AgentRunner } from "../core/loop.js";
import { ToolRegistry } from "../core/tools.js";

const calls: string[] = [];
let first = true;
// 使用实际 Runner 生命周期，资源替身只控制关闭顺序与一次故障。
const runner = new AgentRunner({
  model: {
    async complete() {
      throw new Error("关闭演示不应请求模型");
    },
  },
  tools: new ToolRegistry(),
  systemPrompt: "离线生命周期演示",
  workspace: process.cwd(),
  resources: [
    {
      async close() {
        calls.push("background");
      },
    },
    {
      async close() {
        calls.push("cron");
        if (first) {
          first = false;
          throw new Error("Cron 暂时没能关闭");
        }
      },
    },
    {
      async close() {
        calls.push("mcp");
      },
    },
  ],
});

await assert.rejects(runner.close(), /Cron 暂时没能关闭/);
assert.deepEqual(calls, ["mcp", "cron", "background"]);
console.log(`首轮关闭：${calls.join(" → ")}；cron 失败但 background 仍释放。`);
await assert.rejects(runner.run("不应接收新任务"), /AgentRunner is closed/);
await runner.close();
assert.deepEqual(calls, ["mcp", "cron", "background", "cron"]);
console.log("关闭失败也不再接收回合。第二次 close 只补关 cron。");
