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

const flow = document.querySelector("[data-flow]");
if (flow) {
  const steps = [...flow.nextElementSibling.querySelectorAll("details[data-route]")];
  const actors = [...flow.querySelectorAll("[data-actor]")];
  const previous = flow.querySelector("[data-flow-prev]");
  const next = flow.querySelector("[data-flow-next]");
  const play = flow.querySelector("[data-flow-play]");
  const count = flow.querySelector("[data-flow-count]");
  const route = flow.querySelector("[data-flow-route]");
  let current = 0;
  let timer;

  function pause() {
    window.clearInterval(timer);
    timer = undefined;
    play.textContent = "自动播放";
  }

  function show(index) {
    current = index;
    const step = steps[index];
    steps.forEach((item, i) => { item.open = i === index; });
    actors.forEach((actor) => {
      const name = actor.dataset.actor;
      actor.classList.toggle("flow-source", name === step.dataset.source);
      actor.classList.toggle("flow-target", name === step.dataset.target);
    });
    count.textContent = `第 ${index + 1} / ${steps.length} 步`;
    route.textContent = `${step.dataset.route}：${step.querySelector("strong").textContent}`;
    previous.setAttribute("aria-disabled", String(index === 0));
    next.setAttribute("aria-disabled", String(index === steps.length - 1));
  }

  previous.addEventListener("click", () => {
    pause();
    if (current > 0) show(current - 1);
  });
  next.addEventListener("click", () => {
    pause();
    if (current + 1 < steps.length) show(current + 1);
  });
  play.addEventListener("click", () => {
    if (timer !== undefined) {
      pause();
      return;
    }
    if (current === steps.length - 1) show(0);
    play.textContent = "暂停";
    timer = window.setInterval(() => {
      show(current + 1);
      if (current === steps.length - 1) pause();
    }, 3000);
  });
  steps.forEach((step, index) => {
    step.querySelector("summary").addEventListener("click", (event) => {
      event.preventDefault();
      pause();
      show(index);
    });
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
  });
  show(0);
  flow.hidden = false;
}
