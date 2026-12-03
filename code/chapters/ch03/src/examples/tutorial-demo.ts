import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { buildAgent } from "../bootstrap.js";
import { assistantMessage, toolCall, validateToolPairing } from "../core/messages.js";
import type { ModelClient } from "../core/model.js";
import { PermissionDecision } from "../core/permissions.js";
import { P03 } from "../core/profiles.js";

const root = await mkdtemp(join(tmpdir(), "learn-agent-ch03-demo-"));
try {
  // 内外两个目标都在专用临时目录下；不读取或写入真实项目。
  const workspace = join(root, "workspace");
  const outside = join(root, "outside.txt");
  await mkdir(workspace);
  const candidates = [
    { path: "note.txt", id: "inside-1", denied: false },
    { path: outside, id: "outside-1", denied: true },
  ] as const;

  for (const scenario of candidates) {
    let rounds = 0;
    let approvals = 0;
    let auditEntries = 0;
    const model: ModelClient = {
      async complete(request) {
        rounds += 1;
        if (rounds === 1) {
          return {
            finishReason: "tool_calls",
            message: assistantMessage(null, [
              toolCall(
                scenario.id,
                "write_file",
                JSON.stringify({
                  path: scenario.path,
                  content: "chapter three",
                }),
              ),
            ]),
          };
        }
        const result = request.messages.at(-1);
        if (rounds !== 2 || result?.role !== "tool" || result.toolCallId !== scenario.id) {
          throw new Error("模型没有收到与原请求配对的写入结果");
        }
        const denied = result.content.startsWith("Error [permission_denied]:");
        if (denied !== scenario.denied) throw new Error(`意外的权限结果：${result.content}`);
        console.log(`回填 ${result.toolCallId} → ${result.content}`);
        return { finishReason: "stop", message: assistantMessage(denied ? "拒绝" : "已写入") };
      },
    };
    const runner = buildAgent(P03, {
      model,
      workspace,
      commandRunner: {
        async run() {
          throw new Error("此权限实验不能调用 Shell");
        },
      },
      approvalProvider: {
        async decide(request) {
          approvals += 1;
          if (request.proposedDecision?.behavior !== "ask") throw new Error("预期收到 ask");
          return new PermissionDecision("allow", "离线替身确认一次", "approval");
        },
      },
      auditSink: {
        async record(_request, decision) {
          auditEntries += 1;
          const expected = scenario.denied ? "deny / workspace-boundary" : "allow / approval";
          if (`${decision.behavior} / ${decision.source}` !== expected) {
            throw new Error("审计没有记录预期的最终决定");
          }
          console.log(`审计 → ${decision.behavior} / ${decision.source}`);
        },
      },
    });
    const result = await runner.run("在隔离实验目录观察写入权限");
    validateToolPairing(result.history);
    if (approvals !== (scenario.denied ? 0 : 1) || auditEntries !== 1) {
      throw new Error("审批或审计次数不符合预期");
    }
    console.log(`审批次数 → ${approvals}`);
  }

  const onDisk = await readFile(join(workspace, "note.txt"), "utf8");
  if (onDisk !== "chapter three") throw new Error("获批的笔记没有写入预期内容");
  try {
    await readFile(outside, "utf8");
    throw new Error("拒绝之后外部文件不应存在");
  } catch (error) {
    if (!(error instanceof Error) || !("code" in error) || error.code !== "ENOENT") throw error;
  }
  console.log("磁盘核验 → 工作区内有笔记；工作区外目标不存在");
} finally {
  await rm(root, { recursive: true, force: true });
}
