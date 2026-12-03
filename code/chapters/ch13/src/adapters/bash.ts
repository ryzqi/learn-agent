import { spawn } from "node:child_process";
import type { CommandResult, CommandRunner } from "../core/commands.js";

export interface BashRunnerOptions {
  readonly executable?: string;
  readonly timeoutMs?: number;
  readonly outputLimit?: number;
}

// 本地命令适配器提供执行预算，不提供文件或网络沙箱。
export class BashRunner implements CommandRunner {
  readonly #executable: string;
  readonly #timeoutMs: number;
  readonly #outputLimit: number;

  constructor(options: BashRunnerOptions = {}) {
    this.#executable = options.executable ?? (process.env.AGENT_BASH_PATH?.trim() || "bash");
    this.#timeoutMs = options.timeoutMs ?? 120_000;
    this.#outputLimit = options.outputLimit ?? 50_000;
    if (!Number.isInteger(this.#timeoutMs) || this.#timeoutMs <= 0) {
      throw new Error("timeoutMs must be a positive integer");
    }
    if (!Number.isInteger(this.#outputLimit) || this.#outputLimit <= 0) {
      throw new Error("outputLimit must be a positive integer");
    }
  }

  run(command: string, cwd: string, timeoutOverrideMs?: number): Promise<CommandResult> {
    if (command.length === 0) {
      throw new Error("command must not be empty");
    }
    const timeoutMs = timeoutOverrideMs ?? this.#timeoutMs;
    if (!Number.isInteger(timeoutMs) || timeoutMs <= 0) {
      throw new Error("timeoutMs must be a positive integer");
    }

    return new Promise((resolve, reject) => {
      // 非交互 Bash 仍会检查 BASH_ENV，不能仅依赖 --noprofile / --norc。
      const env = { ...process.env };
      delete env.BASH_ENV;
      delete env.ENV;
      const detached = process.platform !== "win32";
      const child = spawn(this.#executable, ["--noprofile", "--norc", "-c", command], {
        cwd,
        env,
        detached,
        windowsHide: true,
        stdio: ["ignore", "pipe", "pipe"],
      });
      const chunks: string[] = [];
      let outputLength = 0;
      let truncated = false;
      let settled = false;

      const append = (text: string): void => {
        const remaining = this.#outputLimit - outputLength;
        const slice = text.slice(0, remaining);
        if (slice.length > 0) chunks.push(slice);
        outputLength += slice.length;
        if (text.length > remaining) truncated = true;
      };

      // 分别解码两条流，避免多字节 UTF-8 字符被数据块边界截断。
      child.stdout.setEncoding("utf8").on("data", append);
      child.stderr.setEncoding("utf8").on("data", append);

      const finish = (exitCode: number, timedOut: boolean): void => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(
          Object.freeze({ output: chunks.join("").trimEnd(), exitCode, timedOut, truncated }),
        );
      };

      child.once("error", (error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(error);
      });
      child.once("close", (code) => finish(code ?? 1, false));

      const timer = setTimeout(() => {
        // POSIX 可通知整个命令进程组；Windows 只终止直接启动的进程。
        if (child.pid !== undefined) {
          try {
            if (detached) process.kill(-child.pid, "SIGKILL");
            else child.kill("SIGKILL");
          } catch {
            // 进程可能已在预算到期的同一时刻退出。
          }
        }
        // 不让仍持有输出句柄的进程阻塞工具回执。
        child.stdout.destroy();
        child.stderr.destroy();
        finish(1, true);
      }, timeoutMs);
    });
  }
}
