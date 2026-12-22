// Desktop cards layer according to the browser's native scroll position.
// JavaScript updates the transition and rail, while the browser owns wheel and trackpad input.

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
  let position = 0, active = -1;
  const last = new Array(N).fill(null);
  const revealed = new Array(N).fill(false);
  const paused = new Array(N).fill(null);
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
      // Only the two moving chapters need style work. Keep the last page visible on exit.
      const offset = clamp(position - j, -1, j === N - 1 ? 0 : 1);
      if (offset !== last[j]) {
        last[j] = offset;
        const covered = Math.max(0, offset);
        const arrived = 1 + Math.min(0, offset);
        const y = (1 - arrived) * 0.06 * vh - covered * 0.07 * vh;
        heroes[j].style.transform = covered === 0 && arrived === 1 ? "" : `translate3d(0, ${y.toFixed(1)}px, 0) scale(${(1 - covered * 0.05).toFixed(4)})`;
        veils[j].style.opacity = String(Math.max(0.001, covered * 0.5).toFixed(3));
        chapters[j].classList.toggle("is-moving", (covered > 0.001 && covered < 0.999) || (arrived > 0.001 && arrived < 0.999));
        // A page buried under the next one is not painted at all (stops it bleeding through and saves rendering work).
        chapters[j].classList.toggle("is-covered", covered >= 0.999);
      }
      if (!revealed[j] && position >= j - 0.45) { revealed[j] = true; chapters[j].classList.add("is-revealed"); }
    }
    const index = clamp(Math.round(position), 0, N - 1);
    chapters.forEach((chapter, j) => {
      const shouldPause = Math.abs(j - position) >= 1;
      if (paused[j] === shouldPause) return;
      paused[j] = shouldPause;
      chapter.classList.toggle("is-paused", shouldPause);
    });
    if (index !== active) {
      active = index;
      warm(index); warm(index + 1);
      railLinks.forEach((link, j) => (j === index ? link.setAttribute("aria-current", "step") : link.removeAttribute("aria-current")));
    }
    rail?.classList.toggle("is-visible", position > -0.5 && position < N - 0.5);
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
    last.fill(null);
  };

  const scrollToCard = (index) => {
    window.scrollTo({ top: toY(clamp(index, 0, N - 1)), behavior: "smooth" });
  };

  const goTo = (index, hash) => {
    if (!usePager()) return false;
    scrollToCard(index);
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
    const current = toS(window.scrollY);
    if (!direction || current < -0.6 || current > N - 1 + 0.6) return;
    if ((direction < 0 && current <= 0.002) || (direction > 0 && current >= N - 1 - 0.002)) return;
    event.preventDefault();
    const from = direction > 0 ? Math.floor(current + 0.002) : Math.ceil(current - 0.002);
    scrollToCard(from + direction);
  };

  // ---- wiring ----
  let queued = false;
  const onScroll = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (!usePager()) { flow(); return; }
      position = toS(window.scrollY);
      paint();
    });
  };
  const refresh = () => {
    measure();
    last.fill(null);
    if (usePager()) { position = toS(window.scrollY); paint(); }
    else { paused.fill(null); clearInline(); flow(); }
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", refresh);
  window.addEventListener("load", refresh);
  document.fonts?.ready.then(refresh);
  window.addEventListener("keydown", onKey);
  stacked.addEventListener?.("change", refresh);
  refresh();

  return { goTo, indexOf: (card) => chapters.indexOf(card), enabled: usePager };
}
