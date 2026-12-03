"""Check generated pages, local anchors, and repository paths without network access."""

import argparse
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parent.parent
REPO_PREFIX = "/ryzqi/learn-agent/"


class Page(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.ids = set()
        self.links = []
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        anchor = attributes.get("id")
        if anchor:
            self.ids.add(anchor)
        attribute = {"a": "href", "link": "href", "script": "src", "img": "src"}.get(tag)
        if attribute and attributes.get(attribute):
            self.links.append(attributes[attribute])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    output = args.output.resolve()
    expected = {"index.html", *(f"ch{number:02}.html" for number in range(1, 21))}
    if {path.name for path in output.glob("*.html")} != expected:
        raise SystemExit("Expected the index and exactly 20 chapter pages.")
    pages = {name: Page((output / name).read_text(encoding="utf-8")) for name in expected}
    problems = []
    checked = 0
    for name, page in sorted(pages.items()):
        for link in page.links:
            target = urlsplit(link)
            path = unquote(target.path)
            fragment = unquote(target.fragment)
            if not target.netloc and not target.scheme:
                checked += 1
                dest = (output / path).resolve() if path else output / name
                if not dest.is_relative_to(output) or not dest.is_file():
                    problems.append(f"{name}: missing local path {link}")
                elif fragment and dest.name in pages and fragment not in pages[dest.name].ids:
                    problems.append(f"{name}: missing anchor {link}")
                continue
            if target.netloc != "github.com" or not path.startswith(REPO_PREFIX):
                continue
            mode, _, destination = path.removeprefix(REPO_PREFIX).partition("/")
            if mode not in ("blob", "tree") or not destination.startswith("master/"):
                continue
            checked += 1
            repo_path = (ROOT / destination.removeprefix("master/")).resolve()
            exists = repo_path.is_file() if mode == "blob" else repo_path.is_dir()
            if not repo_path.is_relative_to(ROOT) or not exists:
                problems.append(f"{name}: missing repository path {link}")
    if problems:
        raise SystemExit("\n".join(problems))
    print(f"Verified {len(pages)} pages and {checked} local or repository references.")


if __name__ == "__main__":
    main()
