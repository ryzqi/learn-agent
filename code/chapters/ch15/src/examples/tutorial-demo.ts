import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { FileMailboxStore } from "../adapters/mailbox-json.js";
import { MailboxMessageKind, MailboxState } from "../features/mailbox.js";

const root = await mkdtemp(join(tmpdir(), "learn-agent-demo-15-"));
try {
  const mailbox = new FileMailboxStore(root);
  const sent = await mailbox.send("lead", "writer", "整理中文资料", MailboxMessageKind.Task);
  const readMessage = (state: string) =>
    readFile(
      join(root, ".agent_tutorial", "mailboxes", "writer", state, `${sent.id}.json`),
      "utf8",
    );
  console.log("ready：", (await readMessage(MailboxState.Ready)).includes(sent.content));
  const claimed = await mailbox.claim("writer");
  if (claimed === undefined) throw new Error("没有认领到本实验的临时消息");
  console.log("processing：", (await readMessage(MailboxState.Processing)).includes(sent.content));
  console.log("同一条不会再次认领：", (await mailbox.claim("writer")) === undefined);
  await mailbox.ack(claimed);
  console.log("done：", (await readMessage(MailboxState.Done)).includes(sent.content));
  console.log("重复确认：", await mailbox.ack(claimed));
} finally {
  await rm(root, { recursive: true, force: true });
}
