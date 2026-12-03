import { buildAgent } from "../bootstrap.js";
import type { CommandRunner } from "../core/commands.js";
import { assistantMessage, toolCall, validateToolPairing } from "../core/messages.js";
import type { ModelClient } from "../core/model.js";
import { P01 } from "../core/profiles.js";

export async function runLoopTrace(allow: boolean): Promise<readonly string[]> {
  const trace: string[] = [];
  const command = "Write-Output 42";
  const callId = "call-1";
  let turn = 0;
  let executions = 0;

  // 只替换外部模型和进程。循环、参数检查、授权和消息回填都走真实实现。
  const model: ModelClient = {
    async complete(request) {
      turn += 1;
      if (turn === 1) {
        const user = request.messages.at(-1);
        if (
          user?.role !== "user" ||
          !request.tools.some((tool) => tool.function.name === "shell")
        ) {
          throw new Error("第一轮没有收到用户问题或 shell 工具定义");
        }
        trace.push("第 1 轮  程序 → 模型：发送问题和 shell 工具定义");
        trace.push(`第 1 轮  模型 → 程序：${callId} 请求执行 ${command}`);
        return {
          finishReason: "tool_calls",
          message: assistantMessage(null, [toolCall(callId, "shell", JSON.stringify({ command }))]),
        };
      }
      const result = request.messages.at(-1);
      if (turn !== 2 || result?.role !== "tool" || result.toolCallId !== callId) {
        throw new Error("离线模型没有收到与原调用配对的结果");
      }
      const expected = allow ? "42" : "Error [permission_denied]: 读者拒绝";
      if (result.content !== expected) {
        throw new Error(`工具返回了意外结果：${result.content}`);
      }
      trace.push(`第 2 轮  程序 → 模型：${result.toolCallId} = ${result.content}`);
      return {
        finishReason: "stop",
        message: assistantMessage(
          result.content === "42" ? "输出是 42。" : "调用被拒绝，没有执行命令。",
        ),
      };
    },
  };

  const commandRunner: CommandRunner = {
    async run(actualCommand) {
      if (actualCommand !== command) throw new Error("离线示例只接受固定命令");
      executions += 1;
      trace.push("第 1 轮  程序 → 工具：用替身返回 42（未启动 PowerShell）");
      return { output: "42", exitCode: 0, timedOut: false, truncated: false };
    },
  };
  const agent = buildAgent(P01, {
    model,
    commandRunner,
    workspace: process.cwd(),
    maxTurns: 2,
    authorizer: {
      async authorize() {
        return { allowed: allow, reason: allow ? "离线示例允许" : "读者拒绝" };
      },
    },
  });
  const run = await agent.run("运行 Write-Output 42，并告诉我结果");
  validateToolPairing(run.history);
  if (turn !== 2 || executions !== (allow ? 1 : 0)) {
    throw new Error("模型轮次或工具执行次数不符合预期");
  }
  trace.push(`第 2 轮  模型 → 读者：${run.finalText}`);
  return trace;
}
