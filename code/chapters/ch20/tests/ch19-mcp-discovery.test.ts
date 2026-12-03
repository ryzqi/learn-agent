import { describe, expect, test } from "vitest";

import { collectMcpToolPages, MCP_DISCOVERY_MAX_PAGES } from "../src/adapters/mcp-client.js";

describe("bounded MCP tool discovery", () => {
  test("preserves order and publishes only after the last page", async () => {
    const cursors: (string | undefined)[] = [];
    const result = await collectMcpToolPages(async (cursor) => {
      cursors.push(cursor);
      return cursor === undefined
        ? { tools: ["first"], nextCursor: "next" }
        : { tools: ["second"] };
    });
    expect(cursors).toEqual([undefined, "next"]);
    expect(result).toEqual(["first", "second"]);
    expect(Object.isFrozen(result)).toBe(true);
  });

  test("accepts a terminal page exactly at the discovery limit", async () => {
    let count = 0;
    const result = await collectMcpToolPages(async () => {
      count += 1;
      return count < MCP_DISCOVERY_MAX_PAGES
        ? { tools: [count], nextCursor: String(count) }
        : { tools: [count] };
    });
    expect(result).toHaveLength(MCP_DISCOVERY_MAX_PAGES);
  });

  test("stops unique unending pages at the limit without returning a partial result", async () => {
    let count = 0;
    const result = collectMcpToolPages(async () => {
      count += 1;
      return { tools: [count], nextCursor: String(count) };
    });
    await expect(result).rejects.toThrow("exceeded the discovery page limit");
    expect(count).toBe(MCP_DISCOVERY_MAX_PAGES);
  });

  test("still rejects repeated cursors before the limit", async () => {
    await expect(
      collectMcpToolPages(async () => ({ tools: [], nextCursor: "repeated" })),
    ).rejects.toThrow("repeated a pagination cursor");
  });
});
