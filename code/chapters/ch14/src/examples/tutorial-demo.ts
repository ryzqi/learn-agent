import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { JsonCronStore } from "../adapters/cron-json.js";

const root = await mkdtemp(join(tmpdir(), "learn-agent-demo-14-"));
try {
  const store = new JsonCronStore(root);
  const job = await store.scheduleCron({
    cron: "0 9 * * *",
    prompt: "offline schedule demo",
    timezone: "Asia/Shanghai",
    recurring: false,
    durable: true,
    identity: "owner",
    nowUtc: new Date("2026-06-01T12:00:30.000Z"),
  });
  console.log("上海次日 09:00 → UTC", job.nextRunAtUtc.toISOString());
  const before = new Date(job.nextRunAtUtc.valueOf() - 1000);
  console.log("提前一秒产生的事件：", (await store.tick(before)).length);
  const event = (await store.tick(job.nextRunAtUtc))[0];
  if (event === undefined) throw new Error("到期时缺少生成的事件");
  const afterRestart = new JsonCronStore(root);
  console.log(
    "重开存储后保留同一事件：",
    (await afterRestart.pendingEvents())[0]?.eventId === event.eventId,
  );
  await afterRestart.ackEvent(event.eventId);
  console.log("确认后待发：", (await afterRestart.pendingEvents()).length);
} finally {
  await rm(root, { recursive: true, force: true });
}
