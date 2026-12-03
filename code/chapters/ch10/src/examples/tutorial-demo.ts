import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { ToolRegistry } from "../core/tools.js";
import { MemoryRecord, MemorySession, MemoryStore, MemoryType } from "../features/memory.js";
import { DynamicPromptRenderer } from "../features/prompting.js";
import { SkillRegistry } from "../features/skills.js";

const workspace = await mkdtemp(join(tmpdir(), "learn-prompt-"));
try {
  const folder = join(workspace, "skills", "typescript-style");
  await mkdir(folder, { recursive: true });
  await writeFile(
    join(folder, "SKILL.md"),
    "---\nname: typescript-style\ndescription: TypeScript conventions\n---\n# Private body\n",
  );
  const store = new MemoryStore({ workspace });
  await store.add(
    new MemoryRecord({
      name: "project-fact",
      kind: MemoryType.PROJECT,
      description: "Project database rule",
      body: "Always use the integration database.",
    }),
  );
  const memory = new MemorySession({ store });
  await memory.beginTurn("project database rule");

  const renderer = new DynamicPromptRenderer();
  const inputs = {
    identity: "示例助手",
    tools: new ToolRegistry(),
    context: { goal: "read" },
    workspace,
    skills: SkillRegistry.scan(workspace),
    memory,
  };
  const first = renderer.render(inputs);
  const again = renderer.render(inputs);
  const changed = renderer.render({ ...inputs, context: { goal: "summarize" } });
  if (
    first !== again ||
    changed === again ||
    renderer.cacheHits !== 1 ||
    !first.includes("TypeScript conventions") ||
    !first.includes("Always use the integration database.") ||
    first.includes("# Private body")
  ) {
    throw new Error("渲染内容与缓存边界不符合预期");
  }
  console.log(
    "顺序：" +
      [...first.matchAll(/^## ([^\n]+)$/gm)]
        .slice(0, 5)
        .map((m) => m[1])
        .join(" → "),
  );
  console.log("相同输入复用一次；任务目标变化后重新渲染。");
  console.log("带入 Skill 描述和选中记忆，未展开 Skill 正文。");
} finally {
  await rm(workspace, { recursive: true, force: true });
}
