// 正文、章节路线和原生折叠在禁用 JavaScript 时仍可使用。
const toc = document.querySelector(".toc");
const wide = window.matchMedia("(min-width: 900px)");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

if (toc) {
  const syncToc = () => { toc.open = wide.matches; };
  syncToc();
  wide.addEventListener("change", syncToc);
  toc.addEventListener("click", (event) => {
    if (!wide.matches && event.target.closest("a")) toc.open = false;
  });
}

const article = document.querySelector("#article");
const progress = document.querySelector("[data-reading-progress]");
if (article && progress) {
  document.documentElement.classList.add("reader-active");
  let frame = 0;
  const track = () => {
    frame = 0;
    const rect = article.getBoundingClientRect();
    const offset = document.querySelector(".top").offsetHeight;
    const travel = Math.max(1, rect.height - (window.innerHeight - offset));
    const fraction = Math.min(1, Math.max(0, (offset - rect.top) / travel));
    progress.style.transform = `scaleX(${fraction})`;
  };
  const schedule = () => {
    if (!frame) frame = window.requestAnimationFrame(track);
  };
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  track();
}

const search = document.querySelector("[data-chapter-search]");
if (search) {
  const input = search.querySelector("input");
  const output = document.querySelector("[data-search-status]");
  const phases = [...document.querySelectorAll("[data-phase]")].map((section) => ({
    section,
    cards: [...section.querySelectorAll("[data-chapter]")].map((card) => ({
      card,
      haystack: [
        card.dataset.chapter,
        card.dataset.chapter.padStart(2, "0"),
        card.querySelector("h3").textContent,
        card.querySelector("p").textContent,
        section.querySelector("h2").textContent,
      ].join(" ").normalize("NFKC").toLowerCase(),
    })),
  }));
  const filter = () => {
    const query = input.value.trim().normalize("NFKC").toLowerCase();
    const words = query ? query.split(/\s+/) : [];
    let count = 0;
    for (const { section, cards } of phases) {
      let matches = 0;
      for (const { card, haystack } of cards) {
        const match = /^\d{1,2}$/.test(query)
          ? Number(query) === Number(card.dataset.chapter)
          : words.every((word) => haystack.includes(word));
        card.hidden = !match;
        if (match) matches += 1;
      }
      section.hidden = matches === 0;
      count += matches;
    }
    output.hidden = !query;
    output.textContent = count ? `找到 ${count} 章` : "没找到相关章节。试试章号或更短的关键词。";
  };
  input.addEventListener("input", filter);
  search.hidden = false;
  filter();
}

if (navigator.clipboard?.writeText) {
  for (const code of document.querySelectorAll(".prose pre > code, [data-copy-text]")) {
    const pre = code.closest("pre");
    if (pre) pre.tabIndex = 0;
    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "copy";
    copy.textContent = pre ? "复制代码" : "复制命令";
    const status = document.createElement("span");
    status.className = "copy-status";
    status.setAttribute("role", "status");
    if (pre) {
      const bar = document.createElement("div");
      bar.className = "copy-bar";
      bar.append(status, copy);
      pre.before(bar);
    } else {
      code.after(copy, status);
    }
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(code.textContent);
        status.textContent = "已复制";
      } catch {
        status.textContent = "无法自动复制，请手动选中";
      }
    });
  }
}

const flow = document.querySelector("[data-flow]");
if (flow) {
  const steps = [...flow.nextElementSibling.querySelectorAll("details[data-route]")];
  const actors = [...flow.querySelectorAll("[data-actor]")];
  const actorLabels = new Map(actors.map((actor) => [actor.dataset.actor, actor.textContent]));
  const previous = flow.querySelector("[data-flow-prev]");
  const next = flow.querySelector("[data-flow-next]");
  const play = flow.querySelector("[data-flow-play]");
  const count = flow.querySelector("[data-flow-count]");
  const route = flow.querySelector("[data-flow-route]");
  const from = flow.querySelector("[data-flow-from]");
  const to = flow.querySelector("[data-flow-to]");
  const track = flow.querySelector(".flow-track i");
  const signal = document.createElement("span");
  signal.className = "flow-signal";
  track.append(signal);
  let current = 0;
  let timer;
  let pulse;

  function pause() {
    window.clearInterval(timer);
    timer = undefined;
    play.textContent = "自动播放";
  }

  function show(index, animate = true) {
    current = index;
    const step = steps[index];
    steps.forEach((item, i) => { item.open = i === index; });
    actors.forEach((actor) => {
      const name = actor.dataset.actor;
      actor.classList.toggle("flow-source", name === step.dataset.source);
      actor.classList.toggle("flow-target", name === step.dataset.target);
    });
    from.textContent = actorLabels.get(step.dataset.source);
    to.textContent = actorLabels.get(step.dataset.target);
    count.textContent = `第 ${index + 1} / ${steps.length} 步`;
    route.textContent = `${step.dataset.route}：${step.querySelector("strong").textContent}`;
    previous.setAttribute("aria-disabled", String(index === 0));
    next.setAttribute("aria-disabled", String(index === steps.length - 1));
    pulse?.cancel();
    if (animate && !reducedMotion.matches && signal.animate && track.clientWidth > 10) {
      pulse = signal.animate([
        { transform: "translateX(0)", opacity: 0 },
        { opacity: 1, offset: .19 },
        { opacity: 1, offset: .78 },
        { transform: `translateX(${track.clientWidth - 7}px)`, opacity: 0 },
      ], { duration: 530, easing: "ease-in-out" });
    }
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
  reducedMotion.addEventListener("change", () => pulse?.cancel());
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
  });
  show(0, false);
  flow.hidden = false;
}
