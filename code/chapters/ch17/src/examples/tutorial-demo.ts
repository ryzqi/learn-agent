import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { SqliteTaskStore } from "../adapters/task-sqlite.js";
import { TaskClaimError, TaskLeaseExpiredError } from "../features/work-stealing.js";

const root = await mkdtemp(join(tmpdir(), "learn-agent-ch17-"));
const leaseMs = 30_000;
let now = Date.UTC(2026, 0, 1);

try {
  const store = new SqliteTaskStore(root, {
    leaseDurationMs: leaseMs,
    clock: { now: () => new Date(now) },
  });
  const task = await store.createTask({ subject: "起草发布说明" });
  const first = await store.claimNext("alice");
  assert.ok(first);
  console.log("t=0：Alice 认领，Bob 暂时找不到就绪任务。");
  assert.equal(await store.claimNext("bob"), undefined);

  now += leaseMs;
  await assert.rejects(
    store.completeTask(task.id, "alice", first.claimToken),
    TaskLeaseExpiredError,
  );
  const next = await store.claimNext("bob");
  assert.ok(next);
  assert.notEqual(first.claimToken, next.claimToken);
  await assert.rejects(store.completeTask(task.id, "alice", first.claimToken), TaskClaimError);
  console.log("t=30 秒：Alice 的旧认领过期，Bob 接手；旧 token 不能提交。");

  const { task: completed } = await store.completeTask(task.id, "bob", next.claimToken);
  assert.equal(completed.status, "completed");
  console.log(`任务结束：${completed.owner} → ${completed.status}`);
} finally {
  await rm(root, { recursive: true, force: true });
}
