// Homepage chapters as pages (docs/chapter-pager-plan.md).
// One number, S, is the page position (0 = first chapter, fractional while moving). It maps to scrollTop, so
// keyboard, scrollbar and anchors keep working. A trackpad swipe moves S 1:1 with the fingers from the first
// wheel event; on release a critically damped spring carries on at the finger's velocity. A page transition is
// only a function of S, so it reverses perfectly.
import { follow } from "./graphics.js?v=20261212-bd1";

const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));

export function initPager({ chapters, section, rail, motion, reducedMotion, cardTop }) {
  const N = chapters.length;
  const stacked = window.matchMedia("(min-width: 1000px) and (min-height: 680px)");
  const railLinks = Array.from(rail?.querySelectorAll("a") || []);
  const heroes = chapters.map((c) => c.querySelector(":scope > .xp-hero"));
  const veils = chapters.map((c) => c.querySelector(":scope > .xp-veil"));
  const usePager = () => motion && !reducedMotion && stacked.matches;

  let top0 = 0, pageH = 1;
  const measure = () => {
    top0 = cardTop(chapters[0]);
    const hold = chapters[0].nextElementSibling;
    pageH = chapters[0].offsetHeight + (hold?.classList.contains("xp-hold") ? hold.offsetHeight : 0);
    if (!pageH) pageH = window.innerHeight;
  };
  const toS = (y) => (y - top0) / pageH;
  const toY = (s) => top0 + s * pageH;

  // ---- painting (a function of S only) ----
  let S = 0, active = -1;
  const last = new Array(N).fill("");
  const revealed = new Array(N).fill(false);
  // Backdrops ship as a small file; the sharp one is only fetched for the chapter being read and the next,
  // so nine large images never compete on a slow connection.
  const warm = (j) => {
    const img = chapters[j]?.querySelector(".xp-backdrop img[data-hd]");
    if (!img) return;
    img.sizes = "100vw";
    img.srcset = img.dataset.hd;
    img.removeAttribute("data-hd");
  };
  const paint = () => {
    const vh = window.innerHeight;
    for (let j = 0; j < N; j += 1) {
      const covered = j === N - 1 ? 0 : clamp(S - j); // how far the next page has slid over this one
      const arrived = clamp(S - (j - 1));              // how far this page itself has slid in
      const key = `${covered.toFixed(3)}|${arrived.toFixed(3)}`;
      if (key !== last[j]) {
        last[j] = key;
        const y = (1 - arrived) * 0.06 * vh - covered * 0.07 * vh;
        heroes[j].style.transform = covered === 0 && arrived === 1 ? "" : `translate3d(0, ${y.toFixed(1)}px, 0) scale(${(1 - covered * 0.05).toFixed(4)})`;
        veils[j].style.opacity = String(Math.max(0.001, covered * 0.5).toFixed(3));
        chapters[j].classList.toggle("is-moving", (covered > 0.001 && covered < 0.999) || (arrived > 0.001 && arrived < 0.999));
        // A page buried under the next one is not painted at all (stops it bleeding through and saves rendering work).
        chapters[j].classList.toggle("is-covered", covered >= 0.999);
      }
      if (!revealed[j] && S >= j - 0.45) { revealed[j] = true; chapters[j].classList.add("is-revealed"); }
    }
    const index = clamp(Math.round(S), 0, N - 1);
    chapters.forEach((chapter, j) => chapter.classList.toggle("is-paused", Math.abs(j - S) >= 1));
    if (index !== active) {
      active = index;
      warm(index); warm(index + 1);
      railLinks.forEach((link, j) => (j === index ? link.setAttribute("aria-current", "step") : link.removeAttribute("aria-current")));
    }
    rail?.classList.toggle("is-visible", S > -0.5 && S < N - 0.5);
  };
  const render = (value, drive) => {
    S = value;
    if (drive) window.scrollTo({ top: toY(S), behavior: "instant" });
    paint();
  };

  // Plain flow (phones, short windows, reduced motion): no page motion, just which chapter is current.
  const flow = () => {
    const vh = window.innerHeight;
    let current = -1;
    // Read every position before changing any class, so a scroll costs one layout, not one per chapter.
    const tops = chapters.map((chapter) => chapter.getBoundingClientRect().top);
    const box = section.getBoundingClientRect();
    tops.forEach((top, j) => { if (top <= vh * 0.5) current = j; });
    if (stacked.matches) chapters.forEach((chapter, j) => chapter.classList.toggle("is-covered", j < N - 1 && tops[j + 1] <= 1));
    chapters.forEach((chapter, j) => chapter.classList.toggle("is-paused", current === -1 ? j !== 0 || tops[j] > vh : !(j === current || j === current + 1)));
    rail?.classList.toggle("is-visible", box.top < vh * 0.5 && box.bottom > vh * 0.5);
    if (box.top < vh * 1.5) { warm(Math.max(current, 0)); warm(Math.max(current, 0) + 1); }
    railLinks.forEach((link, j) => (j === current ? link.setAttribute("aria-current", "step") : link.removeAttribute("aria-current")));
  };
  const clearInline = () => {
    heroes.forEach((hero) => { hero.style.transform = ""; });
    veils.forEach((veil) => { veil.style.opacity = ""; });
    chapters.forEach((chapter) => chapter.classList.remove("is-moving", "is-covered"));
    last.fill("");
  };

  // ---- gestures ----
  let phase = "idle"; // idle | drag | settle | cooldown
  let frame = 0, target = 0, velocity = 0, tail = 0, base = 0, drag = 0;
  let lastWheel = 0, lastAbs = 0, committedAt = 0, samples = [];
  const pageDistance = () => window.innerHeight * 0.85; // wheel pixels per page

  const settleTo = (to, startVelocity = 0) => {
    clearTimeout(tail);
    target = clamp(Math.round(to), 0, N - 1);
    velocity = startVelocity;
    const distance = Math.abs(target - S);
    const response = Math.min(0.7, 0.34 + Math.max(0, distance - 1) * 0.06);
    phase = "settle";
    committedAt = performance.now();
    let previous = performance.now();
    const step = (now) => {
      const dt = Math.min(0.1, (now - previous) / 1000);
      previous = now;
      for (let left = dt; left > 0; left -= 1 / 120) [S, velocity] = follow(S, velocity, target, response, Math.min(left, 1 / 120));
      if (!Number.isFinite(S)) S = target;
      if (Math.abs(S - target) < 0.0006 && Math.abs(velocity) < 0.004) {
        render(target, true);
        phase = "cooldown";
        return;
      }
      render(S, true);
      frame = requestAnimationFrame(step);
    };
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(step);
  };

  const endDrag = () => {
    if (phase !== "drag") return;
    const progress = drag - base;
    let rate = 0;
    if (samples.length > 1) {
      const recent = samples.slice(-4), span = (recent[recent.length - 1][0] - recent[0][0]) / 1000 || 0.05;
      rate = recent.reduce((sum, item) => sum + item[1], 0) / pageDistance() / Math.max(span, 0.03);
    }
    const direction = Math.sign(progress) || Math.sign(rate);
    const commit = direction !== 0 && (Math.abs(progress) > 0.16 || (Math.abs(rate) > 1.2 && Math.sign(rate) === direction));
    settleTo(commit ? base + direction : base, commit && Math.sign(rate) === direction ? clamp(rate, -6, 6) : 0);
  };

  const scrollable = (node, dy) => {
    for (; node && node !== document.body; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (!/(auto|scroll)/.test(style.overflowY) || node.scrollHeight <= node.clientHeight + 1) continue;
      if (dy > 0 ? node.scrollTop + node.clientHeight < node.scrollHeight - 1 : node.scrollTop > 0) return true;
    }
    return false;
  };

  const onWheel = (event) => {
    if (!usePager() || event.ctrlKey || event.defaultPrevented) return;
    const dy = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1);
    const abs = Math.abs(dy);
    if (abs < Math.abs(event.deltaX) || abs < 0.5) return; // sideways swipes (history gestures) stay native
    const now = event.timeStamp, gap = now - lastWheel;
    const fresh = gap > 120 || (abs > lastAbs * 1.6 && abs >= 12);
    lastWheel = now; lastAbs = abs;
    if (phase === "cooldown" && gap > 90) phase = "idle";
    if (phase === "idle") {
      // Outside the pages (above the first, below the last) scrolling stays native.
      if (S < -0.6 || S > N - 1 + 0.6) return;
      if (S <= 0.002 && dy < 0) return;
      if (S >= N - 1 - 0.002 && dy > 0) return;
      if (scrollable(event.target, dy)) return;
      if (S < 0 && dy > 0) { event.preventDefault(); settleTo(0); return; }                 // first page arriving
      if (S > N - 1 && dy < 0) { event.preventDefault(); settleTo(N - 1); return; }         // returning to the last page
    } else if ((phase === "settle" || phase === "cooldown") && !(fresh && now - committedAt > 220)) {
      event.preventDefault(); // the momentum tail of the swipe that just landed
      return;
    }
    if (phase !== "drag") {
      // A fresh swipe grabs the page wherever it is, even mid-flight.
      cancelAnimationFrame(frame);
      phase = "drag"; base = clamp(Math.round(S), 0, N - 1); drag = S; samples = [];
    }
    event.preventDefault();
    if (samples.length === 0 && abs >= 40 && gap > 140) { settleTo(base + Math.sign(dy)); return; } // a mouse-wheel notch
    samples.push([now, dy]);
    drag = clamp(drag + dy / pageDistance(), Math.max(base - 1, 0), Math.min(base + 1, N - 1));
    render(drag, true);
    if (Math.abs(drag - base) >= 0.999) { // reached the next page: commit and swallow the rest of the momentum
      clearTimeout(tail);
      phase = "cooldown"; committedAt = now;
      render(base + Math.sign(drag - base), true);
      return;
    }
    clearTimeout(tail);
    tail = setTimeout(endDrag, 70);
  };

  const goTo = (index, hash) => {
    if (!usePager()) return false;
    cancelAnimationFrame(frame); clearTimeout(tail);
    settleTo(index);
    if (hash) history.replaceState(null, "", hash);
    return true;
  };

  const editable = (node) => node?.closest?.("input, textarea, select, [contenteditable='true']");
  const onKey = (event) => {
    if (!usePager() || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || editable(event.target)) return;
    let direction = 0;
    if (event.key === "ArrowDown" || event.key === "PageDown") direction = 1;
    else if (event.key === "ArrowUp" || event.key === "PageUp") direction = -1;
    else if (event.key === " " && !event.target.closest?.("button, a, summary, [role='button']")) direction = event.shiftKey ? -1 : 1;
    if (!direction || S < -0.6 || S > N - 1 + 0.6) return;
    if ((direction < 0 && S <= 0.002) || (direction > 0 && S >= N - 1 - 0.002)) return;
    event.preventDefault();
    const from = direction > 0 ? Math.floor(S + 0.002) : Math.ceil(S - 0.002);
    settleTo(clamp(from + direction, 0, N - 1));
  };

  // ---- wiring ----
  let queued = false;
  const onScroll = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (!usePager()) { flow(); return; }
      if (phase === "drag" || phase === "settle") return; // the pager owns the scroll position
      S = toS(window.scrollY);
      paint();
    });
  };
  const refresh = () => {
    measure();
    if (usePager()) { S = toS(window.scrollY); paint(); }
    else { cancelAnimationFrame(frame); phase = "idle"; clearInline(); flow(); }
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", refresh);
  window.addEventListener("load", refresh);
  document.fonts?.ready.then(refresh);
  window.addEventListener("wheel", onWheel, { passive: false });
  window.addEventListener("keydown", onKey);
  stacked.addEventListener?.("change", refresh);
  refresh();

  return { goTo, indexOf: (card) => chapters.indexOf(card), enabled: usePager };
}
