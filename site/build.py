"""Build the static tutorial from the existing Markdown and visual chapter guides."""

import argparse
import json
import re
import shutil
import subprocess
from functools import cache
from hashlib import sha256
from html import escape
from pathlib import Path
from urllib.parse import quote, unquote, urlsplit

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
REPO = "https://github.com/ryzqi/learn-agent"
PHASES = [
    (1, "执行基础", "让一次工具调用从请求走到结果。"),
    (5, "上下文与知识", "让计划、知识和记忆在需要时进入上下文。"),
    (11, "可靠执行与任务系统", "让任务在限流、中断和定时触发之后仍有据可查。"),
    (15, "多 Agent 协作与隔离", "让队友能交接、认领，并在独立目录工作。"),
    (19, "动态扩展与总装", "接入 MCP，再验证整个运行时怎样工作和退出。"),
]


@cache
def asset_url(name):
    version = sha256((SITE / name).read_bytes()).hexdigest()[:12]
    return f"./{name}?v={version}"


def page(title, content, description):
    return f"""<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(title)} · Agent 架构实操</title>
<meta name="description" content="{escape(description, quote=True)}">
<link rel="stylesheet" href="{asset_url('reader.css')}">
<script src="{asset_url('reader.js')}" defer></script>
</head>
<body>
<a href="#main" class="skip">跳到主要内容</a>
<header class="top"><div class="top-inner">
<a class="brand" href="./index.html"><span class="brand-mark" aria-hidden="true">A↗</span> Agent 架构实操</a>
<nav class="top-links" aria-label="站点导航">
<a href="./index.html#curriculum">章节</a><a href="{REPO}">GitHub <span aria-hidden="true">→</span></a>
</nav>
</div><div class="reading-progress" data-reading-progress aria-hidden="true"></div></header>
{content}
<footer><span>Agent 架构实操</span> <a href="{REPO}/blob/master/docs/review.md">逐章更新说明 →</a> <a href="{REPO}">源码与许可 →</a></footer>
</body>
</html>
"""


def article_url(path):
    return f"{REPO}/blob/master/{quote(path.name)}"


def chapter_url(number):
    return f"./ch{number:02}.html"


def render_article(article, published):
    document = json.loads(subprocess.check_output(
        ["pandoc", "--from=gfm-raw_html", "--to=json", str(article)], encoding="utf-8"
    ))
    outline = []

    def visit(value):
        if isinstance(value, list):
            for item in value:
                visit(item)
            return
        if not isinstance(value, dict):
            return
        kind = value.get("t")
        content = value.get("c")
        if kind == "Header":
            level, attributes, inlines = content
            if level <= 2:
                outline.append((attributes[0], heading_text(inlines)))
            content[0] = max(2, level)
        elif kind in ("Link", "Image"):
            target = content[-1]
            parsed = urlsplit(target[0])
            if parsed.path and not parsed.scheme and not parsed.netloc:
                path = unquote(parsed.path)
                chapter = published.get(Path(path).name)
                if chapter and kind == "Link":
                    target[0] = chapter_url(chapter)
                else:
                    local_path = ROOT / path.removeprefix("/")
                    mode = "tree" if local_path.is_dir() else "blob"
                    target[0] = f"{REPO}/{mode}/master/{quote(path.removeprefix('/').removeprefix('./'))}"
                if parsed.query:
                    target[0] += f"?{parsed.query}"
                if parsed.fragment:
                    target[0] += f"#{parsed.fragment}"
            if kind == "Image":
                content[0][2].extend([["loading", "lazy"], ["referrerpolicy", "no-referrer"]])
        if content is not None:
            visit(content)

    visit(document["blocks"])
    html = subprocess.check_output(
        ["pandoc", "--from=json", "--to=html5", "--wrap=none"],
        input=json.dumps(document), encoding="utf-8"
    )
    return html, outline


def heading_text(inlines):
    words = []
    for item in inlines:
        kind = item["t"]
        content = item.get("c")
        if kind in ("Space", "SoftBreak", "LineBreak"):
            words.append(" ")
        elif kind == "Str":
            words.append(content)
        elif kind == "Code":
            words.append(content[1])
        elif kind in ("Link", "Image"):
            words.append(heading_text(content[1]))
        elif isinstance(content, list) and all(isinstance(child, dict) for child in content):
            words.append(heading_text(content))
    return "".join(words)


def index(articles, guides):
    sections = []
    shortcuts = []
    for position, (start, label, description) in enumerate(PHASES, 1):
        end = PHASES[position][0] - 1 if position < len(PHASES) else len(articles)
        slug = f"phase-{position}"
        shortcuts.append(f'<a href="#{slug}">{label}</a>')
        cards = []
        for number in range(start, end + 1):
            guide = guides[number]
            intro = escape(guide["intro"])
            title = escape(guide["title"])
            cards.append(
                f'<a class="chapter-card" data-chapter="{number}" href="{chapter_url(number)}">'
                f'<span class="num">CH {number:02}</span>'
                f'<h3>{title}</h3><p>{intro}</p>'
                '<span class="card-action">进入章节 <span aria-hidden="true">→</span></span></a>'
            )
        sections.append(f"""
<section class="phase" id="{slug}" data-phase>
  <header class="phase-head">
    <span class="phase-index" aria-hidden="true">{position:02}</span>
    <div><p class="phase-range">第 {start:02}–{end:02} 章</p>
    <h2>{label}</h2><p>{description}</p></div>
  </header>
  <div class="cards">{"".join(cards)}</div>
</section>""")
    description = "20 章中文教程：用 TypeScript 亲手搭建 AI Agent 的执行、权限、记忆与调度系统。"
    return page("课程目录", f"""
<main id="main" class="home">
<header class="home-hero">
  <div class="hero-copy">
    <p class="kicker"><span class="signal-dot"></span> 开源课程 <span> / </span> TYPESCRIPT</p>
    <h1>亲手搭建<br><em>Agent Harness</em></h1>
    <p class="home-lead">模型决定下一步，Harness 把决定变成可验证的结果。跟着 20 章完整教程，从第一次工具调用走到权限、记忆、协作与 MCP。</p>
    <div class="hero-links"><a class="primary" href="{chapter_url(1)}">从第 1 章开始 <span aria-hidden="true">→</span></a>
    <a href="#curriculum">浏览课程路线</a></div>
  </div>
  <figure class="hero-trace">
    <div class="trace-top"><span class="trace-dots" aria-hidden="true">● ● ●</span><span>SESSION / 001</span><span>离线示意</span></div>
    <ol>
      <li><span class="trace-no">01</span><div><span>模型提出请求</span><code>tool_call · call-1</code></div></li>
      <li><span class="trace-no">02</span><div><span>运行时校验并执行</span><code>policy: allow · result: 42</code></div></li>
      <li><span class="trace-no">03</span><div><span>用原编号把结果交还模型</span><code>tool_result · call-1</code></div></li>
    </ol>
    <figcaption>第 1 章的最小循环：请求、执行、回填。</figcaption>
  </figure>
</header>
<div class="course-facts" aria-label="课程内容">
  <div><strong>20</strong><span>章完整正文</span></div>
  <div><strong>05</strong><span>个学习阶段</span></div>
  <div><strong>20</strong><span>个离线实验</span></div>
</div>
<section id="curriculum" class="curriculum" aria-labelledby="curriculum-title">
  <div class="curriculum-head">
    <div><p class="kicker">课程路线</p><h2 id="curriculum-title">每一章，多实现一项能力</h2></div>
    <div class="chapter-search" data-chapter-search hidden>
      <label for="chapter-query">查找章节</label>
      <input type="search" id="chapter-query" placeholder="例如：权限、MCP、03" aria-controls="chapter-list">
    </div>
  </div>
  <nav class="phase-nav" aria-label="按阶段跳转">{"".join(shortcuts)}</nav>
  <p data-search-status role="status" hidden></p>
  <div id="chapter-list">{"".join(sections)}</div>
</section>
</main>""", description)


def render_flow(flow, steps, actors=None):
    if not flow:
        return "", ""
    if actors is None:
        actors = {"reader": "读者", "runtime": "程序", "model": "模型", "tool": "工具"}
    if (
        not isinstance(actors, dict)
        or not 2 <= len(actors) <= 5
        or any(not isinstance(label, str) or not label.strip() for label in actors.values())
    ):
        raise ValueError("Flow must define 2 to 5 named actors.")
    if len(flow) != len(steps) or any(source not in actors or target not in actors
                                      for source, target, _ in flow):
        raise ValueError("Flow routes must match the chapter steps and use known actors.")
    nodes = "".join(
        f'<li data-actor="{escape(key)}">{escape(label)}</li>'
        for key, label in actors.items()
    )
    routes = [
        f' data-source="{escape(source)}" data-target="{escape(target)}" data-route="{escape(label)}"'
        for source, target, label in flow
    ]
    return f"""
<div class="flow" data-flow hidden>
  <div class="flow-heading"><strong>这一步发生了什么？</strong><span data-flow-count></span></div>
  <ul class="flow-actors" aria-label="演示角色" style="--actor-count: {len(actors)}">{nodes}</ul>
  <div class="flow-track" aria-hidden="true"><span data-flow-from></span><i></i><span data-flow-to></span></div>
  <p class="flow-route" role="status" data-flow-route></p>
  <div class="flow-controls" role="group" aria-label="演示播放控制">
    <button type="button" data-flow-prev>上一步</button>
    <button type="button" data-flow-next>下一步</button>
    <button type="button" data-flow-play>自动播放</button>
  </div>
</div>""", routes


def render_lab(number, lab):
    if not lab:
        return ""
    test = lab.get("test", "")
    observations = lab.get("observe", [])
    if not re.fullmatch(rf"chapters/ch{number:02}/tests/[a-zA-Z0-9_.-]+[.]test[.]ts", test):
        raise ValueError(f"Chapter {number:02} lab must point to a test in its own chapter.")
    if not (ROOT / "code" / test).is_file():
        raise ValueError(f"Chapter {number:02} test file not found: {test}")
    if not isinstance(observations, list) or not observations or any(
        not isinstance(item, str) or not item.strip() for item in observations
    ):
        raise ValueError(f"Chapter {number:02} has no valid lab observations.")
    checks = "".join(f"<li>{escape(item)}</li>" for item in observations)
    source = f"{REPO}/blob/master/code/{quote(test)}"
    filename = "print-loop-trace.ts" if number == 1 else "tutorial-demo.ts"
    example = f"chapters/ch{number:02}/src/examples/{filename}"
    if not (ROOT / "code" / example).is_file():
        raise ValueError(f"Chapter {number:02} example not found: {example}")
    example_url = f"{REPO}/blob/master/code/{quote(example)}"
    return f"""
<section class="lab-card" aria-labelledby="lab-card-title">
  <p class="section-label">动手 / LAB</p>
  <h3 id="lab-card-title">在本机复现</h3>
  <p>在 Bash 中进入仓库的 <code>code/</code> 目录，先运行 <code>npm ci</code>。实验先打印运行结果，再跑回归断言，无需 API Key。</p>
  <div class="lab-terminal"><code class="lab-command" data-copy-text>npm run demo -- {number:02}</code></div>
  <ol>{checks}</ol>
  <div class="source-links"><a href="{example_url}">运行示例 →</a><a href="{source}">回归断言 →</a></div>
</section>"""

def chapter(number, guide, article, guides, published):
    html, outline = render_article(article, published)
    steps = []
    flow, routes = render_flow(guide.get("flow"), guide["steps"], guide.get("actors"))
    for index, (title, explanation, state) in enumerate(guide["steps"], 1):
        first = " open" if index == 1 else ""
        route = routes[index - 1] if routes else ""
        steps.append(f"""<li><details{first}{route}>
<summary><span class="step-index">{index:02}</span><strong>{escape(title)}</strong></summary>
<div class="step-body"><p>{escape(explanation)}</p><code>{escape(state)}</code></div>
</details></li>""")

    question, answer = map(escape, guide["quiz"])
    toc = "".join(f'<li><a href="#{escape(identifier, quote=True)}">{escape(title)}</a></li>'
                  for identifier, title in outline)
    neighbors = "".join(
        f'<a href="{chapter_url(other)}">{label}<strong>{escape(guides[other]["title"])}</strong></a>'
        for other, label in [(number - 1, "← 上一章"), (number + 1, "下一章 →")]
        if other in guides
    )
    phase_number, phase_label, _ = next(phase for phase in reversed(PHASES) if phase[0] <= number)
    phase_index = next(i for i, phase in enumerate(PHASES, 1) if phase[0] == phase_number)
    return page(guide["title"], f"""
<main id="main" class="reader">
<header class="chapter-hero">
<nav class="breadcrumbs" aria-label="章节路径"><a href="./index.html#curriculum">课程目录</a>
<span aria-hidden="true">/</span><a href="./index.html#phase-{phase_index}">{phase_label}</a></nav>
<div class="chapter-title"><span class="chapter-number">{number:02}<span> / 20</span></span><h1>{escape(guide["title"])}</h1></div>
<p class="chapter-lead">{escape(guide["intro"])}</p>
<div class="hero-links">
<a class="primary" href="#walkthrough">看案例 <span aria-hidden="true">↓</span></a>
<a href="#lab-card-title">跑离线实验</a>
<a href="#article">阅读全文</a>
<a href="{REPO}/tree/master/code/chapters/ch{number:02}">配套代码 →</a>
<a href="{article_url(article)}">Markdown 原文 →</a>
</div>
</header>
<div class="reading-grid">
<aside><nav aria-label="本章目录"><details class="toc">
<summary>本章目录</summary>
<ul><li><a href="#walkthrough">分步演示</a></li><li><a href="#lab-card-title">离线实验</a></li>{toc}</ul>
</details></nav></aside>
<div class="reading-column">
<section class="walkthrough" id="walkthrough" aria-labelledby="walkthrough-title">
<p class="section-label">观察 / TRACE</p>
<h2 id="walkthrough-title">跟着案例走一遍</h2>
<p class="walkthrough-lead">每一步都标出谁在行动，以及此刻的状态。</p>
{flow}
<ol class="steps">{"".join(steps)}</ol>
{render_lab(number, guide.get("lab"))}
<div class="quiz"><h3>读前自测</h3><p>{question}</p>
<details><summary>查看答案</summary><p>{answer}</p></details></div>
</section>
<article class="prose" id="article" aria-label="教程正文"><p class="section-label article-label">精读 / ARTICLE</p>{html}</article>
<nav class="neighbors" aria-label="相邻章节">{neighbors}</nav>
</div>
</div>
</main>""", guide["intro"])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    articles = {int(path.name.split(".", 1)[0]): path for path in ROOT.glob("[0-9]*.md")}
    guides = {int(path.stem): json.loads(path.read_text(encoding="utf-8"))
              for path in (SITE / "chapters").glob("*.json")}
    expected = set(range(1, 21))
    if guides.keys() != expected or articles.keys() != expected:
        raise ValueError("All 20 source chapters and visual guides are required.")
    if any(not guide.get("flow") or not guide.get("lab") for guide in guides.values()):
        raise ValueError("Every visual chapter requires a flow and a reproducible lab.")
    published = {articles[number].name: number for number in guides}

    output = args.output
    output.mkdir(parents=True, exist_ok=True)
    for asset in ("reader.css", "reader.js"):
        shutil.copyfile(SITE / asset, output / asset)
    (output / ".nojekyll").touch()
    (output / "index.html").write_text(index(articles, guides), encoding="utf-8")
    for number, guide in sorted(guides.items()):
        (output / chapter_url(number)).write_text(
            chapter(number, guide, articles[number], guides, published), encoding="utf-8"
        )
    print(f"Built {len(guides)} visual chapters in {output}")


if __name__ == "__main__":
    main()
