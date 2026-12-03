import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { assistantMessage, userMessage } from "../core/messages.js";
import { MemorySession, MemoryStore } from "../features/memory.js";

const workspace = await mkdtemp(join(tmpdir(), "learn-memory-"));
const databaseRule = "Always use the integration database.";
const releaseRule = "Write release notes under release-notes.";

try {
  // 第一个会话只替换模型的提取回复，记录校验和磁盘提交都使用真实存储。
  await new MemorySession({
    store: new MemoryStore({ workspace }),
    extractor: {
      async extract() {
        return JSON.stringify([
          {
            name: "project-fact",
            type: "project",
            description: "Project database rule",
            body: databaseRule,
          },
          {
            name: "release-fact",
            type: "project",
            description: "Release note rule",
            body: releaseRule,
          },
        ]);
      },
    },
  }).complete([
    userMessage("Remember our database and release notes rules."),
    assistantMessage("Recorded."),
  ]);

  // 另建实例重新读盘，不复用上个会话的内存。
  const next = new MemorySession({
    store: new MemoryStore({ workspace }),
    selector: {
      async select(_query, catalog) {
        if (catalog.includes(databaseRule) || catalog.includes(releaseRule)) {
          throw new Error("目录不应包含原文");
        }
        return '["project-fact"]';
      },
    },
  });
  await next.beginTurn("Which database should I use?");
  const selectedContext = next.beforeModel()[0]?.content ?? "";
  if (
    next.lastError !== undefined ||
    !selectedContext.includes(databaseRule) ||
    selectedContext.includes(releaseRule)
  ) {
    throw new Error("新会话应只收到选中的数据库约定");
  }
  console.log("跨会话重新读取：project-fact");
  console.log(databaseRule);
  console.log("未选中的发布说明不会进入主请求。");
} finally {
  await rm(workspace, { recursive: true, force: true });
}
