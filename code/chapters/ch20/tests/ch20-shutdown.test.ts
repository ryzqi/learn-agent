import { describe, expect, test } from "vitest";

import { AgentRunner, type AsyncResource } from "../src/core/loop.js";
import { assistantMessage } from "../src/core/messages.js";
import { ToolRegistry } from "../src/core/tools.js";

function build(resources: readonly AsyncResource[]): AgentRunner {
  return new AgentRunner({
    model: {
      async complete() {
        return { message: assistantMessage("done"), finishReason: "stop" };
      },
    },
    tools: new ToolRegistry(),
    systemPrompt: "test",
    workspace: process.cwd(),
    resources,
  });
}

function deferred(): { promise: Promise<void>; resolve(): void } {
  let resolve = () => {};
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("P20 supervised shutdown", () => {
  test("continues reverse order and retries only resources that failed", async () => {
    const closed: string[] = [];
    const failure = new Error("cron unavailable");
    let fail = true;
    const runner = build([
      {
        async close() {
          closed.push("supervisor");
        },
      },
      {
        async close() {
          closed.push("cron");
          if (fail) {
            fail = false;
            throw failure;
          }
        },
      },
      {
        async close() {
          closed.push("mcp");
        },
      },
    ]);

    await expect(runner.close()).rejects.toBe(failure);
    expect(closed).toEqual(["mcp", "cron", "supervisor"]);
    await expect(runner.run("should not run")).rejects.toThrow("AgentRunner is closed");
    await expect(runner.runEvents()).rejects.toThrow("AgentRunner is closed");

    await runner.close();
    await runner.close();
    expect(closed).toEqual(["mcp", "cron", "supervisor", "cron"]);
  });

  test("cannot tear down shared resources while a user turn is active", async () => {
    const finish = deferred();
    const started = deferred();
    let closes = 0;
    const runner = new AgentRunner({
      model: {
        async complete() {
          started.resolve();
          await finish.promise;
          return { message: assistantMessage("done"), finishReason: "stop" };
        },
      },
      tools: new ToolRegistry(),
      systemPrompt: "test",
      workspace: process.cwd(),
      resources: [
        {
          async close() {
            closes += 1;
          },
        },
      ],
    });

    const run = runner.run("test");
    await started.promise;
    try {
      await expect(runner.close()).rejects.toThrow("while a turn is running");
      expect(closes).toBe(0);
    } finally {
      finish.resolve();
      await run;
    }
    await runner.close();
    expect(closes).toBe(1);
  });
});
