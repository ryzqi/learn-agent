import assert from "node:assert/strict";
import { mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { SubprocessGitRunner } from "../adapters/git.js";
import { SqliteTaskStore } from "../adapters/task-sqlite.js";
import { WorktreeRuntime } from "../features/worktrees.js";
import type { ToolContext } from "../core/tools.js";

const root = await realpath(await mkdtemp(join(tmpdir(), "learn-agent-ch18-")));
const git = new SubprocessGitRunner();

async function runGit(...args: string[]): Promise<void> {
  const result = await git.run(args, root);
  assert.equal(result.returncode, 0, `git ${args.join(" ")}: ${result.stderr}`);
}

try {
  await runGit("init", "-b", "main");
  await runGit("config", "--local", "core.hooksPath", join(root, "disabled-hooks"));
  await runGit(
    "-c",
    "user.name=Learn Agent",
    "-c",
    "user.email=example@example.test",
    "-c",
    "commit.gpgSign=false",
    "commit",
    "--allow-empty",
    "-m",
    "initial",
  );

  const store = new SqliteTaskStore(root);
  const runtime = new WorktreeRuntime({ workspace: root, store, gitRunner: git });
  for (const owner of ["alice", "bob"]) {
    const task = await store.createTask({ subject: `编写 ${owner} 的说明` });
    await runtime.createWorktree({
      taskId: task.id,
      name: owner,
      integrationRef: "refs/heads/main",
    });
    const context: ToolContext = { workspace: root, identity: owner, executionScope: {} };
    await runtime.claimTask(task.id, context);
    const { workspace } = await runtime.resolve(context);
    assert.notEqual(workspace, root);

    // 示例只写一个固定文件名，验证认领得到的两个真实 Git 目录相互隔离。
    await writeFile(join(workspace, "result.txt"), owner, "utf8");
    assert.equal(await readFile(join(workspace, "result.txt"), "utf8"), owner);
    console.log(`${owner} 的工作目录：result.txt = ${owner}`);
  }

  await assert.rejects(readFile(join(root, "result.txt"), "utf8"), { code: "ENOENT" });
  console.log("主工作区没有 result.txt；两个任务各自写入自己的 Worktree。");
} finally {
  await rm(root, { recursive: true, force: true });
}
