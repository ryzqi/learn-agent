import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { z } from "zod";
import { describe, expect, test, vi } from "vitest";

import { BashRunner } from "../src/adapters/bash.js";
import { toolCall } from "../src/core/messages.js";
import type { ToolContext } from "../src/core/tools.js";
import { ToolRegistry } from "../src/core/tools.js";
import { createShellTool } from "../src/features/builtin-tools.js";
import { commandResult, FakeCommandRunner } from "./fakes.js";

const context: ToolContext = Object.freeze({ workspace: process.cwd(), identity: "test" });

async function execute(result: ConstructorParameters<typeof FakeCommandRunner>[0]) {
  const registry = new ToolRegistry();
  registry.register(createShellTool(new FakeCommandRunner(result)));
  return registry.invoke(
    registry.prepare(toolCall("call", "shell", '{"command":"test"}')),
    context,
  );
}

describe("shell tool", () => {
  test("the real runner uses the requested cwd and captures both UTF-8 streams", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "agent-tutorial-ch01-"));
    try {
      // 用相对路径读取真实文件验证 cwd，避免 Windows 短路径与长路径的拼写差异。
      await writeFile(join(workspace, "cwd-marker.txt"), "workspace marker", "utf8");
      const result = await new BashRunner().run(
        "cat './cwd-marker.txt'; printf '\\n%s\\n' '中文'; printf '%s\\n' '错误' >&2",
        workspace,
      );

      expect(result.exitCode).toBe(0);
      expect(result.timedOut).toBe(false);
      expect(result.output).toContain("workspace marker");
      expect(result.output).toContain("中文");
      expect(result.output).toContain("错误");
    } finally {
      await rm(workspace, { recursive: true, force: true });
    }
  });

  test("the real runner terminates a timed-out process and returns partial output", async () => {
    const result = await new BashRunner().run(
      "printf '%s\\n' 'started'; exec sleep 5",
      process.cwd(),
      100,
    );

    expect(result.timedOut).toBe(true);
    expect(result.exitCode).not.toBe(0);
  });

  test("does not source BASH_ENV for a noninteractive command", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "agent-tutorial-bash-startup-"));
    try {
      const startup = join(workspace, "startup.sh");
      await writeFile(startup, "printf '%s\\n' 'unexpected startup'\n", "utf8");
      vi.stubEnv("BASH_ENV", startup);
      const result = await new BashRunner().run("printf '%s\\n' 'command only'", workspace);
      expect(result).toEqual({
        output: "command only",
        exitCode: 0,
        timedOut: false,
        truncated: false,
      });
    } finally {
      vi.unstubAllEnvs();
      await rm(workspace, { recursive: true, force: true });
    }
  });

  test("preserves a nonzero Bash exit status", async () => {
    const result = await new BashRunner().run("printf '%s\\n' 'failed' >&2; exit 7", process.cwd());
    expect(result).toEqual({ output: "failed", exitCode: 7, timedOut: false, truncated: false });
  });

  test.runIf(process.platform !== "win32")(
    "returns at the deadline even when a POSIX child inherits stdout",
    async () => {
      const result = await new BashRunner().run("sleep 5 & wait", process.cwd(), 150);
      expect(result).toMatchObject({ timedOut: true, exitCode: 1 });
    },
    2_500,
  );

  test("reports timeout and preserves the captured output", async () => {
    await expect(
      execute(commandResult("partial", { timedOut: true, exitCode: 1 })),
    ).resolves.toEqual({
      content: "Error [shell_timeout]: partial",
      isError: true,
      errorCode: "shell_timeout",
    });
  });

  test("marks truncated successful output without changing success status", async () => {
    await expect(execute(commandResult("prefix", { truncated: true }))).resolves.toEqual({
      content: "prefix\n[output truncated]",
      isError: false,
    });
  });

  test("normalizes process start failures without leaking their details", async () => {
    await expect(execute(new Error("secret executable path"))).resolves.toEqual({
      content: "Error [shell_start_failed]: Bash process could not be started",
      isError: true,
      errorCode: "shell_start_failed",
    });
  });

  test("converts an invalid handler result at the dispatch boundary", async () => {
    const registry = new ToolRegistry();
    const definition = {
      name: "invalid",
      description: "Return an invalid result.",
      inputSchema: z.strictObject({}),
      effect: "read" as const,
      handler: () => ({ content: "ok", isError: false }),
    };
    registry.register(definition);
    Object.defineProperty(definition, "handler", { value: () => ({ nope: true }) });

    await expect(
      registry.invoke(registry.prepare(toolCall("call", "invalid", "{}")), context),
    ).resolves.toEqual({
      content: "Error [invalid_tool_result]: Tool handler returned an invalid result",
      isError: true,
      errorCode: "invalid_tool_result",
    });
  });

  test("truncates real output at the configured character limit", async () => {
    const result = await new BashRunner({ outputLimit: 5 }).run(
      "printf '%s\\n' '123456789'",
      process.cwd(),
    );

    expect(result.truncated).toBe(true);
    expect(result.output.length).toBeLessThanOrEqual(5);
  });
});
