import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { APIError } from "openai";

import { OpenAIChatModel } from "../adapters/openai-chat.js";
import { buildAgent } from "../bootstrap.js";
import { assistantMessage } from "../core/messages.js";
import type { ModelClient } from "../core/model.js";
import { PermissionDecision } from "../core/permissions.js";
import { P11 } from "../core/profiles.js";
import { RecoveryConfig } from "../features/recovery.js";

const workspace = await mkdtemp(join(tmpdir(), "learn-recovery-"));
try {
  const common = {
    workspace,
    recoveryConfig: new RecoveryConfig({ primaryModel: "primary", fallbackModel: "fallback" }),
    approvalProvider: {
      async decide() {
        return new PermissionDecision("deny", "offline demo", "demo");
      },
    },
    auditSink: {
      async record() {},
    },
  };

  const budgets: (number | undefined)[] = [];
  const replay: ModelClient = {
    async complete(request) {
      if (request.tools.length === 0) {
        return { message: assistantMessage("[]"), finishReason: "stop" };
      }
      budgets.push(request.maxTokens);
      return budgets.length === 1
        ? { message: assistantMessage("discarded"), finishReason: "length" }
        : { message: assistantMessage("done"), finishReason: "stop" };
    },
  };
  const result = await buildAgent(P11, { ...common, model: replay }).run("work");
  if (
    budgets.join(",") !== "8000,64000" ||
    result.history.map((message) => message.content).join(",") !== "work,done"
  ) {
    throw new Error("截断回复没按预期恢复");
  }
  console.log("截断：8000 → 64000；正式历史 work → done。");

  const quota = new APIError(429, { code: "insufficient_quota" }, undefined, new Headers());
  let attempts = 0;
  const model = new OpenAIChatModel(
    { baseUrl: "https://example.test/v1", apiKey: "unused-offline", model: "primary" },
    {
      chat: {
        completions: {
          async create() {
            attempts += 1;
            if (attempts > 1) throw new Error("额度耗尽不应再次请求");
            throw quota;
          },
        },
      },
    },
  );
  try {
    await buildAgent(P11, { ...common, model }).run("work");
    throw new Error("额度耗尽不应交付成功");
  } catch (error) {
    if (error !== quota || attempts !== 1) throw error;
  }
  console.log("额度耗尽：1 次请求；不重试、不切备用模型。");
} finally {
  await rm(workspace, { recursive: true, force: true });
}
