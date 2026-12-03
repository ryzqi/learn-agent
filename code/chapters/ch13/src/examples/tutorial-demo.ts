import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { JsonBackgroundJobStore } from "../adapters/background-json.js";
import { EventInbox } from "../core/events.js";
import { toolSuccess } from "../core/tools.js";
import { BackgroundCapacityError, JobSupervisor } from "../features/background.js";

const root = await mkdtemp(join(tmpdir(), "learn-agent-demo-13-"));
const inbox = new EventInbox();
const supervisor = new JobSupervisor({
  store: new JsonBackgroundJobStore(root),
  inbox,
  capacity: 1,
});
let release = () => {};
const gate = new Promise<void>((resolve) => {
  release = resolve;
});
try {
  const id = await supervisor.submit({
    sourceToolCallId: "lesson-13",
    toolName: "demo",
    // 真 Supervisor、真状态文件；只用本地 Promise 替代外部命令。
    operation: async () => {
      await gate;
      return toolSuccess("slow complete");
    },
  });
  console.log("提交后：", (await supervisor.getJob(id)).status);
  try {
    await supervisor.submit({
      sourceToolCallId: "lesson-13-overflow",
      toolName: "demo",
      operation: async () => toolSuccess("should not start"),
    });
    throw new Error("容量为 1 时，第二项作业不应启动");
  } catch (error) {
    if (!(error instanceof BackgroundCapacityError)) throw error;
    console.log("容量用尽：", error.name);
  }
  release();
  await supervisor.waitIdle();
  const job = await supervisor.getJob(id);
  console.log("完成后：", job.status, job.result?.content);
  console.log(
    "完成事件：",
    inbox.drain().map((event) => event.toPayload()),
  );
} finally {
  release();
  await supervisor.close();
  await rm(root, { recursive: true, force: true });
}
