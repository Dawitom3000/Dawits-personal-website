// Desktop cards layer according to the browser's native scroll position.
// JavaScript updates the transition and rail, while the browser owns wheel and trackpad input.

const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));

export function initPager({ chapters, section, rail, motion, reducedMotion, cardTop }) {
  const N = chapters.length;
  const stacked = window.matchMedia("(min-width: 1000px) and (min-height: 680px)");
  const railLinks = Array.from(rail?.querySelectorAll("a") || []);
  const heroes = chapters.map((c) => c.querySelector(":scope > .xp-hero"));
  const veils = chapters.map((c) => c.querySelector(":scope > .xp-veil"));
  // Graphics' one-off CSS entrances start from opacity 0 and are paused off screen, so they would play (blank) just
  // as a page slides in. Finish them now: every page is complete before it is seen; loops and story beats still run.
  if (motion) section.getAnimations?.({ subtree: true }).forEach((a) => {
    if (a.animationName && a.effect?.getComputedTiming().endTime !== Infinity) a.finish();
  });
  const usePager = () => motion && !reducedMotion && stacked.matches;

  let top0 = 0, pageH = 1, lifts = [];
  const measure = () => {
    top0 = cardTop(chapters[0]);
    const hold = chapters[0].nextElementSibling;
    pageH = chapters[0].offsetHeight + (hold?.classList.contains("xp-hold") ? hold.offsetHeight : 0);
    if (!pageH) pageH = window.innerHeight;
    // A page's content is centred, so its first third is only backdrop. While it slides in, the content rides up by
    // `lift` so it arrives with the page's top edge, and eases down to its resting place as the page lands.
    lifts = chapters.map((chapter) => {
      const tops = [".xp-hero-copy", ".xp-hero:not(.xp-layout-overlay) .xp-graphic"].map((selector) => {
        let top = 0, node = chapter.querySelector(selector);
        if (!node) return Infinity;
        for (; node && node !== chapter; node = node.offsetParent) top += node.offsetTop;
        return top;
      });
      return Math.max(0, Math.min(...tops) - 44);
    });
    marks.forEach((mark, j) => { mark.style.top = `${j * pageH}px`; });
  };
  const toS = (y) => (y - top0) / pageH;
  const toY = (s) => top0 + s * pageH;

  // ---- painting (a function of S only) ----
  let position = 0, active = -1, target = -1, before = 0, jumping = 0, rest = 0;
  const last = new Array(N).fill(null);
  const revealed = new Array(N).fill(false);
  const paused = new Array(N).fill(null);
  // Backdrops ship as a small file; the sharp one is only fetched for the chapter being read and the next,
  // so nine large images never compete on a slow connection.
  const warm = (j) => {
    const img = chapters[j]?.querySelector(".xp-backdrop img[data-hd]");
    if (!img) return;
    const hd = img.dataset.hd;
    img.removeAttribute("data-hd");
    // Swap only once the sharp file is decoded, so the backdrop never blinks while it is on screen.
    const next = new Image();
    next.fetchPriority = "low";
    next.sizes = "100vw";
    next.srcset = hd;
    next.decode().then(() => { img.sizes = "100vw"; img.srcset = hd; }).catch(() => {});
  };
  // The drawn scenes are CSS backgrounds: fetch and decode them once the first screen is done.
  const artwork = [];
  const warmArtwork = () => chapters.forEach((chapter) => {
    const scene = chapter.querySelector(".xp-backdrop[data-scene]");
    const url = scene && getComputedStyle(scene).backgroundImage.match(/url\("?([^")]+)/)?.[1];
    if (!url) return;
    const img = new Image();
    img.src = url;
    img.decode().catch(() => {});
    artwork.push(img); // keep the decoded copy alive
  });
  if (document.readyState === "complete") warmArtwork(); else window.addEventListener("load", warmArtwork, { once: true });
  // Lazy pictures inside a page's graphic are fetched two pages ahead (Safari's own lazy margin is short).
  const prepare = (j) => {
    if (document.readyState !== "complete") return;
    chapters[j]?.querySelectorAll('img[loading="lazy"]').forEach((img) => {
      if (img.clientWidth) img.sizes = `${img.clientWidth}px`; // "auto" sizing only works while lazy
      img.loading = "eager";
    });
  };
  // Layers are made and dropped two pages away from the one on screen, never at its edge.
  // Buried pages are inert: nothing the reader cannot see takes focus.
  const states = new Array(N).fill("");
  const setState = (j, near, buried, deep) => {
    const state = `${near}${buried}${deep}`;
    if (states[j] === state) return;
    states[j] = state;
    chapters[j].classList.toggle("is-near", near);
    chapters[j].classList.toggle("is-covered", buried && deep);
    chapters[j].inert = buried;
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
        const y = -(1 - arrived) * lifts[j] - covered * 0.07 * vh;
        heroes[j].style.transform = covered === 0 && arrived === 1 ? "" : `translate3d(0, ${y.toFixed(1)}px, 0) scale(${(1 - covered * 0.05).toFixed(4)})`;
        veils[j].style.opacity = String(Math.max(0.001, covered * 0.5).toFixed(3));
      }
      const past = position - j;
      setState(j, Math.abs(past) < 2.5, j < N - 1 && past >= 0.999, past >= 2.5);
      if (!revealed[j] && position >= j - 0.9) { revealed[j] = true; chapters[j].classList.add("is-revealed"); }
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
      prepare(index); prepare(index + 1); prepare(index + 2);
      railLinks.forEach((link, j) => (j === index ? link.setAttribute("aria-current", "step") : link.removeAttribute("aria-current")));
    }
    rail?.classList.toggle("is-visible", position > -0.5 && position < N - 0.5);
    aim();
  };
  // Browsers snap to the nearest page, which throws a gentle swipe or a mouse-wheel notch back where it started. So only
  // the page the reader is heading for is offered: past 6% of the way it is the next one. Outside the pages, no snapping.
  const marks = chapters.map(() => {
    const mark = document.createElement("span");
    mark.className = "xp-snap-mark";
    mark.setAttribute("aria-hidden", "true");
    section.append(mark);
    return mark;
  });
  const setTarget = (next) => {
    if (next === target) return;
    marks[next]?.classList.add("is-on");
    marks[target]?.classList.remove("is-on");
    target = next;
    document.documentElement.classList.toggle("xp-snap", next >= 0);
  };
  const aim = () => {
    const moved = position - before;
    before = position;
    // Landed: let go, so links, the scrollbar and find-in-page are never pulled back to this page.
    clearTimeout(rest);
    rest = setTimeout(() => { if (target >= 0 && Math.abs(position - target) < 0.004) setTarget(-1); }, 120);
    if (jumping || Math.abs(moved) < 0.0005) return;
    const next = moved > 0 ? Math.ceil(position - 0.06) : Math.floor(position + 0.06);
    const near = Math.abs(next - position) < (next === 0 && moved > 0 || next === N - 1 && moved < 0 ? 0.6 : 1);
    setTarget(near && next >= 0 && next < N ? next : -1);
  };
  // Plain flow (phones, short windows, reduced motion): no page motion, just which chapter is current.
  const flow = () => {
    const vh = window.innerHeight;
    let current = -1;
    // Read every position before changing any class, so a scroll costs one layout, not one per chapter.
    const tops = chapters.map((chapter) => chapter.getBoundingClientRect().top);
    const box = section.getBoundingClientRect();
    tops.forEach((top, j) => { if (top <= vh * 0.5) current = j; });
    if (stacked.matches) chapters.forEach((chapter, j) => setState(j, false, j < N - 1 && tops[j + 1] <= 1, j < N - 3 && tops[j + 3] <= vh * 0.5));
    chapters.forEach((chapter, j) => chapter.classList.toggle("is-paused", current === -1 ? j !== 0 || tops[j] > vh : !(j === current || j === current + 1)));
    rail?.classList.toggle("is-visible", box.top < vh * 0.5 && box.bottom > vh * 0.5);
    if (box.top < vh * 1.5) { warm(Math.max(current, 0)); warm(Math.max(current, 0) + 1); prepare(Math.max(current, 0) + 1); }
    railLinks.forEach((link, j) => (j === current ? link.setAttribute("aria-current", "step") : link.removeAttribute("aria-current")));
  };
  const clearInline = () => {
    heroes.forEach((hero) => { hero.style.transform = ""; });
    veils.forEach((veil) => { veil.style.opacity = ""; });
    chapters.forEach((chapter, j) => setState(j, false, false, false));
    last.fill(null);
    setTarget(-1);
  };

  const scrollToCard = (index) => {
    // Keyboard and index jumps go straight to their page; aiming resumes once they arrive.
    setTarget(-1);
    clearTimeout(jumping);
    jumping = setTimeout(() => { jumping = 0; }, 900);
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
