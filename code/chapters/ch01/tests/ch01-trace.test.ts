import { describe, expect, test } from "vitest";

import { runLoopTrace } from "../src/examples/loop-trace.js";

describe("第 1 章离线演示", () => {
  test("模拟执行后把 42 按原 ID 回填", async () => {
    const trace = await runLoopTrace(true);
    expect(trace).toHaveLength(5);
    expect(trace[2]).toContain("未启动 PowerShell");
    expect(trace[3]).toContain("call-1 = 42");
    expect(trace[4]).toContain("输出是 42");
  });

  test("拒绝时不触发工具，错误仍按原 ID 回填", async () => {
    const trace = await runLoopTrace(false);
    expect(trace).toHaveLength(4);
    expect(trace[2]).toContain("call-1 = Error [permission_denied]");
    expect(trace[3]).toContain("没有执行命令");
  });
});
