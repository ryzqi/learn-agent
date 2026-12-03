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
    (1, "执行基础"),
    (5, "上下文与知识"),
    (11, "可靠执行与任务系统"),
    (15, "多 Agent 协作与隔离"),
    (19, "动态扩展与总装"),
]


@cache
def asset_url(name):
    version = sha256((SITE / name).read_bytes()).hexdigest()[:12]
    return f"./{name}?v={version}"


def page(title, content):
    return f"""<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(title)} · Agent 架构实操</title>
<link rel="stylesheet" href="{asset_url('reader.css')}">
<script src="{asset_url('reader.js')}" defer></script>
</head>
<body>
<a href="#main" class="skip">跳到主要内容</a>
<header class="top"><div class="top-inner">
<a class="brand" href="./index.html"><span>↳</span> Agent 架构实操</a>
<a href="{REPO}">GitHub ↗</a>
</div></header>
{content}
<footer>Agent 架构实操 · <a href="{REPO}">教程仓库</a></footer>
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
    for position, (start, label) in enumerate(PHASES):
        end = PHASES[position + 1][0] if position + 1 < len(PHASES) else len(articles) + 1
        cards = []
        for number in range(start, end):
            guide = guides.get(number)
            original = articles[number]
            if guide:
                title = guide["title"]
                intro = guide["intro"]
                url = chapter_url(number)
                action = "开始阅读 →"
            else:
                title = re.sub(r"（Agent架构实操[^）]+）$", "", original.stem.split(". ", 1)[1])
                intro = ""
                url = article_url(original)
                action = "阅读原文 ↗"
            cards.append(
                f'<a class="chapter-card" href="{url}"><span class="num">{number:02}</span>'
                f'<h3>{escape(title)}</h3><p>{escape(intro)}</p><span class="card-action">{action}</span></a>'
            )
        sections.append(f'<section class="phase"><h2>{label}</h2><div class="cards">{"".join(cards)}</div></section>')
    return page("课程目录", f"""
<main id="main" class="home">
<div class="home-hero">
<p class="kicker">20 章中文教程 · TypeScript</p>
<h1>从零构建<br>AI Agent Harness</h1>
<p class="home-lead">从模型第一次调用工具开始，逐步加入权限、记忆、任务调度和多 Agent 协作。每章先看演示、跑实验，再读完整正文。</p>
<a class="primary" href="{chapter_url(1)}">从 Agent Loop 开始 <span aria-hidden="true">→</span></a>
</div>
{"".join(sections)}
</main>""")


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
    return f"""
<section class="lab-card" aria-labelledby="lab-card-title">
  <h3 id="lab-card-title">在本机复现</h3>
  <p>在仓库的 <code>code/</code> 目录安装依赖后运行。无需 API Key。</p>
  <code class="lab-command">npm run demo -- {number:02}</code>
  <ol>{checks}</ol>
  <a href="{source}">查看实际断言 ↗</a>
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
    return page(guide["title"], f"""
<main id="main" class="reader">
<header class="chapter-hero">
<p class="kicker"><a href="./index.html">课程目录</a> / 第 {number:02} 章</p>
<h1>{escape(guide["title"])}</h1>
<p class="chapter-lead">{escape(guide["intro"])}</p>
<div class="hero-links">
<a class="primary" href="#walkthrough">看案例 <span aria-hidden="true">↓</span></a>
<a href="#lab-card-title">跑离线实验</a>
<a href="#article">阅读全文</a>
<a href="{REPO}/tree/master/code/chapters/ch{number:02}">配套代码 ↗</a>
<a href="{article_url(article)}">Markdown 原文 ↗</a>
</div>
</header>
<div class="reading-grid">
<aside><nav aria-label="本章目录"><details class="toc">
<summary>本章目录</summary>
<ul><li><a href="#walkthrough">案例与自测</a></li>{toc}</ul>
</details></nav></aside>
<div class="reading-column">
<section class="walkthrough" id="walkthrough" aria-labelledby="walkthrough-title">
<h2 id="walkthrough-title">跟着案例走一遍</h2>
{flow}
<ol class="steps">{"".join(steps)}</ol>
{render_lab(number, guide.get("lab"))}
<div class="quiz"><h3>读前自测</h3><p>{question}</p>
<details><summary>查看答案</summary><p>{answer}</p></details></div>
</section>
<article class="prose" id="article" aria-label="教程正文">{html}</article>
<nav class="neighbors" aria-label="相邻章节">{neighbors}</nav>
</div>
</div>
</main>""")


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
