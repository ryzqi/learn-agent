// The article and native disclosures remain readable without JavaScript.
const toc = document.querySelector(".toc");
const wide = window.matchMedia("(min-width: 900px)");

if (toc) {
  const syncToc = () => { toc.open = wide.matches; };
  syncToc();
  wide.addEventListener("change", syncToc);
  toc.addEventListener("click", (event) => {
    if (!wide.matches && event.target.closest("a")) toc.open = false;
  });
}

if (navigator.clipboard?.writeText) {
  for (const code of document.querySelectorAll(".prose pre > code")) {
    const pre = code.parentElement;
    pre.tabIndex = 0;
    const copy = document.createElement("button");
    const status = document.createElement("span");
    copy.type = "button";
    copy.className = "copy";
    copy.textContent = "复制代码";
    status.className = "copy-status";
    status.setAttribute("role", "status");
    pre.before(copy, status);
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(code.textContent);
        status.textContent = "已复制";
      } catch {
        status.textContent = "复制失败，请手动选择代码";
      }
    });
  }
}
