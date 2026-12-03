import assert from "node:assert/strict";

import { collectMcpToolPages, MCP_DISCOVERY_MAX_PAGES } from "../adapters/mcp-client.js";

const tools = await collectMcpToolPages(async (cursor) =>
  cursor === undefined ? { tools: ["lookup"], nextCursor: "page-2" } : { tools: ["list_topics"] },
);
assert.deepEqual(tools, ["lookup", "list_topics"]);
console.log(`完整目录（两页）：${tools.join("、")}`);

let page = 0;
await assert.rejects(
  collectMcpToolPages(async () => {
    page += 1;
    return { tools: [`draft-${page}`], nextCursor: String(page) };
  }),
  /exceeded the discovery page limit/,
);
assert.equal(page, MCP_DISCOVERY_MAX_PAGES);
console.log(`服务始终返回下一页时，第 ${page} 页后停止发现，不返回半张目录。`);
