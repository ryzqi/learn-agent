import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { NodeWorkspaceFileSystem } from "../adapters/filesystem.js";
import { toolCall } from "../core/messages.js";
import { createChapterTwoTools } from "../features/builtin-tools.js";

const workspace = await mkdtemp(join(tmpdir(), "learn-agent-ch02-demo-"));
try {
  const registry = createChapterTwoTools(
    {
      async run() {
        throw new Error("此文件实验不能调用 Shell");
      },
    },
    new NodeWorkspaceFileSystem(),
  ).snapshot();
  const context = { workspace, identity: "offline-reader" };
  const path = "nested/note.txt";
  const steps = [
    { name: "write_file", args: { path, content: "alpha\nbeta\n" } },
    { name: "edit_file", args: { path, old_text: "alpha", new_text: "gamma" } },
    { name: "read_file", args: { path, limit: 1 } },
    { name: "glob", args: { pattern: "**/*.txt" } },
    {
      name: "edit_file",
      args: { path, old_text: "missing", new_text: "replacement" },
      error: "text_not_found",
    },
  ] as const;

  // 来自同一套“准备—执行”入口的实际结果，而不是硬编码的演示输出。
  for (const [index, step] of steps.entries()) {
    const call = toolCall(`file-${index + 1}`, step.name, JSON.stringify(step.args));
    const result = await registry.invoke(registry.prepare(call), context);
    const expectedError = "error" in step ? step.error : undefined;
    if (result.isError !== (expectedError !== undefined) || result.errorCode !== expectedError) {
      throw new Error(`第 ${index + 1} 步返回了意外结果：${result.content}`);
    }
    console.log(`${call.id} · ${call.name} → ${JSON.stringify(result.content)}`);
  }

  const onDisk = await readFile(join(workspace, path), "utf8");
  if (onDisk !== "gamma\nbeta\n") throw new Error("文件内容未通过核对");
  console.log(`磁盘上的完整内容 → ${JSON.stringify(onDisk)}`);
} finally {
  await rm(workspace, { recursive: true, force: true });
}
