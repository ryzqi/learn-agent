import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const codeRoot = fileURLToPath(new URL("../", import.meta.url));
const [, , chapterArgument, ...extra] = process.argv;
const chapter = Number(chapterArgument);
if (
  !/^\d{1,2}$/.test(chapterArgument ?? "") ||
  chapter < 1 ||
  chapter > 20 ||
  extra.length > 0
) {
  console.error("用法：npm run demo -- <章节号 01–20>");
  process.exit(1);
}

if (chapter === 1) {
  const result = spawnSync(
    process.execPath,
    ["--import", "tsx", "chapters/ch01/src/examples/print-loop-trace.ts"],
    { cwd: codeRoot, stdio: "inherit" },
  );
  if (result.error) console.error(result.error.message);
  process.exit(result.status ?? 1);
}

const chapterId = String(chapter).padStart(2, "0");
const guide = JSON.parse(
  readFileSync(new URL(`../../site/chapters/${chapterId}.json`, import.meta.url), "utf8"),
);
const { lab } = guide;
const testPath = new RegExp(`^chapters/ch${chapterId}/tests/[\\w.-]+\\.test\\.ts$`, "u");
if (
  typeof lab?.test !== "string" ||
  !testPath.test(lab.test) ||
  (lab.filter !== undefined && (typeof lab.filter !== "string" || !lab.filter.trim())) ||
  !Array.isArray(lab.observe) ||
  lab.observe.length === 0 ||
  lab.observe.some((line) => typeof line !== "string" || !line.trim())
) {
  console.error(`第 ${chapterId} 章没有有效的离线实验配置。`);
  process.exit(1);
}

const vitest = join(codeRoot, "node_modules", "vitest", "vitest.mjs");
if (!existsSync(vitest)) {
  console.error("请先在 code/ 目录运行 npm ci。");
  process.exit(1);
}
const temp = mkdtempSync(join(tmpdir(), "learn-agent-demo-"));
try {
  const report = join(temp, "result.json");
  const args = [
    vitest,
    "run",
    lab.test,
    "--reporter=default",
    "--reporter=json",
    `--outputFile.json=${report}`,
  ];
  // Vitest 的 -t 接受正则；章节清单写的是普通文本，必须按字面匹配。
  if (lab.filter) args.push("-t", lab.filter.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  console.log(`\n第 ${chapterId} 章离线实验 · ${guide.title}\n`);
  const result = spawnSync(process.execPath, args, { cwd: codeRoot, stdio: "inherit" });
  if (result.error) console.error(result.error.message);
  if (result.status !== 0 || !existsSync(report)) {
    process.exitCode = result.status || 1;
  } else {
    const passed = JSON.parse(readFileSync(report, "utf8")).numPassedTests;
    if (!(passed > 0)) {
      console.error("没有命中任何通过的测试，不能把跳过当成实验成功。");
      process.exitCode = 1;
    } else {
      console.log(`\n已验证（${passed} 项测试通过）：`);
      for (const [index, observation] of lab.observe.entries()) {
        console.log(`  ${index + 1}. ${observation}`);
      }
    }
  }
} finally {
  rmSync(temp, { force: true, recursive: true });
}
