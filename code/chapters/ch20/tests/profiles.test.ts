import { describe, expect, test } from "vitest";

import {
  P01,
  P02,
  P03,
  P04,
  P05,
  P06,
  P07,
  P08,
  P09,
  P10,
  P11,
  P12,
  P13,
  P14,
  P15,
  P16,
  P17,
  P18,
  P19,
  P20,
  profileForChapter,
} from "../src/core/profiles.js";

describe("chapter profiles", () => {
  test("P01 exposes exactly its fixed capabilities", () => {
    expect([...P01.capabilities]).toEqual(["loop", "bash"]);
    expect(P01.capabilities.has("loop")).toBe(true);
    expect(P01.capabilities.has("bash")).toBe(true);
    const capabilities: ReadonlySet<string> = P01.capabilities;
    expect(capabilities.has("policy")).toBe(false);
  });

  test("the capability collection has no mutation API and profile lookup is fixed", () => {
    expect("add" in P01.capabilities).toBe(false);
    expect(profileForChapter(1)).toBe(P01);
    expect(profileForChapter(2)).toBe(P02);
    expect([...P02.capabilities]).toEqual(["loop", "bash", "tool_registry", "files"]);
    expect(profileForChapter(3)).toBe(P03);
    expect([...P03.capabilities]).toEqual(["loop", "bash", "tool_registry", "files", "policy"]);
    expect(profileForChapter(4)).toBe(P04);
    expect([...P04.capabilities]).toEqual([
      "loop",
      "bash",
      "tool_registry",
      "files",
      "policy",
      "hooks",
    ]);
    expect(profileForChapter(5)).toBe(P05);
    expect([...P05.capabilities]).toEqual([
      "loop",
      "bash",
      "tool_registry",
      "files",
      "policy",
      "hooks",
      "todo",
    ]);
    expect(profileForChapter(6)).toBe(P06);
    expect([...P06.capabilities]).toEqual([
      "loop",
      "bash",
      "tool_registry",
      "files",
      "policy",
      "hooks",
      "todo",
      "subagent",
    ]);
    expect(profileForChapter(7)).toBe(P07);
    expect([...P07.capabilities]).toEqual([
      "loop",
      "bash",
      "tool_registry",
      "files",
      "policy",
      "hooks",
      "todo",
      "subagent",
      "skills",
    ]);
    expect(profileForChapter(8)).toBe(P08);
    expect([...P08.capabilities]).toEqual([
      "loop",
      "bash",
      "tool_registry",
      "files",
      "policy",
      "hooks",
      "todo",
      "subagent",
      "skills",
      "artifacts",
      "compaction",
    ]);
    expect(profileForChapter(9)).toBe(P09);
    expect([...P09.capabilities]).toEqual([
      "loop",
      "bash",
      "tool_registry",
      "files",
      "policy",
      "hooks",
      "todo",
      "subagent",
      "skills",
      "artifacts",
      "compaction",
      "memory",
    ]);
    expect(profileForChapter(10)).toBe(P10);
    expect([...P10.capabilities]).toEqual([
      "loop",
      "bash",
      "tool_registry",
      "files",
      "policy",
      "hooks",
      "todo",
      "subagent",
      "skills",
      "artifacts",
      "compaction",
      "memory",
      "dynamic_prompt",
    ]);
    expect(profileForChapter(11)).toBe(P11);
    expect([...P11.capabilities]).toEqual([...P10.capabilities, "recovery"]);
    expect(profileForChapter(12)).toBe(P12);
    expect([...P12.capabilities]).toEqual([...P11.capabilities, "task_dag_json"]);
    expect(profileForChapter(13)).toBe(P13);
    expect([...P13.capabilities]).toEqual([...P12.capabilities, "background"]);
    expect(profileForChapter(14)).toBe(P14);
    expect([...P14.capabilities]).toEqual([...P13.capabilities, "cron"]);
    expect(profileForChapter(15)).toBe(P15);
    expect([...P15.capabilities]).toEqual([...P14.capabilities, "teammate", "mailbox"]);
    expect(profileForChapter(16)).toBe(P16);
    expect([...P16.capabilities]).toEqual([...P15.capabilities, "protocol", "plan_gate"]);
    expect(profileForChapter(17)).toBe(P17);
    expect(profileForChapter(18)).toBe(P18);
    expect([...P18.capabilities]).toEqual([...P17.capabilities, "worktree"]);
    expect(profileForChapter(19)).toBe(P19);
    expect([...P19.capabilities]).toEqual([...P18.capabilities, "mcp"]);
    expect(profileForChapter(20)).toBe(P20);
    expect([...P20.capabilities]).toEqual([...P19.capabilities, "full_harness"]);
  });

  test.each([0, 21, 1.5, Number.NaN])("rejects invalid chapter %s", (chapter) => {
    expect(() => profileForChapter(chapter)).toThrow("chapter must be an integer from 1 to 20");
  });
});
