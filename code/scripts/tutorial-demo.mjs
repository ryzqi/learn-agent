import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const codeRoot = fileURLToPath(new URL("../", import.meta.url));
const [, , chapterArgument, ...extra] = process.argv;
const chapter = Number(chapterArgument);
const all = chapterArgument === "--all";
if (
  (!all && (!/^\d{1,2}$/.test(chapterArgument ?? "") || chapter < 1 || chapter > 20)) ||
  extra.length > 0
) {
  console.error("用法：npm run demo -- <章节号 01–20 | --all>");
  process.exit(1);
}

const vitest = join(codeRoot, "node_modules", "vitest", "vitest.mjs");
if (!existsSync(vitest)) {
  console.error("请先在 code/ 目录运行 npm ci。");
  process.exit(1);
}

function run(args) {
  const result = spawnSync(process.execPath, args, { cwd: codeRoot, stdio: "inherit" });
  if (result.error) console.error(result.error.message);
  return result.status ?? 1;
}

function runChapter(number) {
  const id = String(number).padStart(2, "0");
  const guide = JSON.parse(
    readFileSync(new URL(`../../site/chapters/${id}.json`, import.meta.url), "utf8"),
  );
  const { lab } = guide;
  const testPath = new RegExp(`^chapters/ch${id}/tests/[\\w.-]+\\.test\\.ts$`, "u");
  if (
    typeof lab?.test !== "string" ||
    !testPath.test(lab.test) ||
    (lab.filter !== undefined && (typeof lab.filter !== "string" || !lab.filter.trim())) ||
    !Array.isArray(lab.observe) ||
    lab.observe.length === 0 ||
    lab.observe.some((line) => typeof line !== "string" || !line.trim())
  ) {
    console.error(`第 ${id} 章没有有效的离线实验配置。`);
    return 1;
  }

  console.log(`\n第 ${id} 章离线实验 · ${guide.title}\n`);
  const example =
    number === 1
      ? "chapters/ch01/src/examples/print-loop-trace.ts"
      : `chapters/ch${id}/src/examples/tutorial-demo.ts`;
  if (!existsSync(join(codeRoot, example))) {
    console.error(`第 ${id} 章缺少可运行的离线示例。`);
    return 1;
  }
  const demoStatus = run(["--import", "tsx", example]);
  if (demoStatus !== 0) return demoStatus;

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
    const testStatus = run(args);
    if (testStatus !== 0 || !existsSync(report)) return testStatus || 1;
    const passed = JSON.parse(readFileSync(report, "utf8")).numPassedTests;
    if (!(passed > 0)) {
      console.error("没有命中任何通过的测试，不能把跳过当成实验成功。");
      return 1;
    }
    console.log(`\n已验证（${passed} 项测试通过）：`);
    for (const [index, observation] of lab.observe.entries()) {
      console.log(`  ${index + 1}. ${observation}`);
    }
    return 0;
  } finally {
    rmSync(temp, { force: true, recursive: true });
  }
}

const chapters = all ? Array.from({ length: 20 }, (_, index) => index + 1) : [chapter];
const failures = chapters.filter((number) => runChapter(number) !== 0);
if (all) console.log(`\n离线实验通过：${chapters.length - failures.length}/${chapters.length} 章。`);
if (failures.length > 0) {
  console.error(`失败章节：${failures.join("、")}`);
  process.exitCode = 1;
}
