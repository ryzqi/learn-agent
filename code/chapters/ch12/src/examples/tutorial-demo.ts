import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { JsonTaskStore } from "../adapters/task-json.js";
import { TaskBlockedError } from "../features/tasks.js";

const workspace = await mkdtemp(join(tmpdir(), "learn-task-dag-"));

try {
  const store = new JsonTaskStore(workspace);
  const schema = await store.createTask({ subject: "schema" });
  const endpoints = await store.createTask({ subject: "endpoints", blockedBy: [schema.id] });
  const docs = await store.createTask({ subject: "docs", blockedBy: [schema.id] });
  const tests = await store.createTask({ subject: "tests", blockedBy: [schema.id, endpoints.id] });

  async function expectBlocked(active: JsonTaskStore, id: string) {
    try {
      await active.claimTask(id, "driver");
    } catch (error) {
      if (error instanceof TaskBlockedError) return;
      throw error;
    }
    throw new Error("应拒绝认领未就绪任务");
  }

  await expectBlocked(store, endpoints.id);
  console.log("预先认领 endpoints：TaskBlockedError。");
  await store.claimTask(schema.id, "driver");
  const first = await store.completeTask(schema.id, "driver");
  const unlocked = first.unblocked
    .map((task) => task.subject)
    .sort()
    .join(", ");
  if (
    unlocked !== "docs, endpoints" ||
    first.unblocked.some((task) => task.status !== "pending") ||
    (await store.getTask(docs.id)).status !== "pending"
  ) {
    throw new Error("schema 完成后应只解锁待认领的 docs 与 endpoints");
  }
  console.log("完成 schema：docs、endpoints 就绪，状态仍是 pending。");

  const restarted = new JsonTaskStore(workspace);
  await expectBlocked(restarted, tests.id);
  console.log("重建存储：tests 仍等待 endpoints。");
  await restarted.claimTask(endpoints.id, "driver");
  const second = await restarted.completeTask(endpoints.id, "driver");
  if (second.unblocked.length !== 1 || second.unblocked[0]?.id !== tests.id) {
    throw new Error("完成 endpoints 后应只解锁 tests");
  }
  console.log("完成 endpoints：tests 就绪，等待认领。");
} finally {
  await rm(workspace, { recursive: true, force: true });
}
