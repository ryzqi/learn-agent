import { equal, match } from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { SkillRegistry } from "../features/skills.js";

const root = await mkdtemp(join(tmpdir(), "agent-course-ch07-"));
try {
  const directory = join(root, "skills", "python-style");
  await mkdir(directory, { recursive: true });
  const body = "Use pathlib for filesystem paths.";
  await writeFile(
    join(directory, "SKILL.md"),
    `---\nname: python-style\ndescription: Python project conventions\n---\n${body}\n`,
    "utf8",
  );

  const registry = SkillRegistry.scan(root);
  const catalog = registry.renderCatalog();
  match(catalog, /python-style/);
  match(catalog, /Python project conventions/);
  equal(catalog.includes(body), false);
  equal((await registry.loadSkill("python-style")).trim(), body);
  console.log("目录：python-style / Python project conventions");
  console.log(`按名称加载后：${body}`);
} finally {
  await rm(root, { recursive: true, force: true });
}
