import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { JsonProtocolStore } from "../adapters/protocol-json.js";
import { createProtocolMailboxMessage, ProtocolMessageKind } from "../features/mailbox.js";
import { ProtocolMismatchError, ProtocolRequestKind } from "../features/protocol.js";

const root = await mkdtemp(join(tmpdir(), "learn-agent-demo-16-"));
const now = new Date("2026-07-30T08:00:00.000Z");
try {
  const store = new JsonProtocolStore(root, { clock: () => now });
  const request = await store.createRequest({
    kind: ProtocolRequestKind.PlanApproval,
    sender: "alice",
    target: "lead",
    content: "write the file",
  });
  const response = createProtocolMailboxMessage({
    id: randomUUID(),
    sender: "lead",
    recipient: "alice",
    kind: ProtocolMessageKind.PlanApprovalResponse,
    content: "approved",
    createdAtUtc: now,
    requestId: request.id,
    approved: true,
  });
  try {
    await store.validateResponse({ ...response, recipient: "bob" });
    throw new Error("发给 Bob 的响应不应当匹配");
  } catch (error) {
    if (!(error instanceof ProtocolMismatchError)) throw error;
    console.log("收件人不匹配：", error.name, (await store.getRequest(request.id)).status);
  }
  const resolved = await store.consumeResponse(response);
  console.log("收到有效响应：", resolved.status);
  console.log(
    "重投保留同一决议：",
    (await store.consumeResponse(response)).resolution?.messageId === response.id,
  );
} finally {
  await rm(root, { recursive: true, force: true });
}
