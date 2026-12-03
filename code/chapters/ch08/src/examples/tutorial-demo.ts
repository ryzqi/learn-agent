import { equal, match } from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { toolSuccess } from "../core/tools.js";
import { CompactionManager } from "../features/compaction.js";

const workspace = await mkdtemp(join(tmpdir(), "agent-course-ch08-"));
try {
  const manager = new CompactionManager({
    workspace,
    summarizer: {
      async summarize() {
        throw new Error("此实验只演示大结果落盘，不涉及模型摘要");
      },
    },
  });
  const atLimit = "甲".repeat(10_000);
  const aboveLimit = `${atLimit}甲`;
  const result = await manager.compactToolResults([toolSuccess(atLimit), toolSuccess(aboveLimit)]);
  equal(result.results[0]?.content, atLimit);
  match(result.results[1]?.content ?? "", /<persisted-tool-result>/);
  const artifact = result.artifacts.at(0);
  if (!artifact) throw new Error("缺少结果产物");
  equal(result.artifacts.length, 1);
  equal(artifact.resultIndex, 1);
  equal(artifact.reference.originalBytes, 30_003);
  equal(await readFile(artifact.reference.path, "utf8"), aboveLimit);
  console.log("30,000 字节结果保留；30,003 字节结果落盘并以引用回填");
  console.log("从产物读回原文，内容与输入完全相同");
} finally {
  await rm(workspace, { recursive: true, force: true });
}
