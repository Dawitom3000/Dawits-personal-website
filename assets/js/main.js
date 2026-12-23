import { initGraphics, spring, follow as springStep } from "./graphics.js?v=20261222-arrive3";
import { initPager } from "./pager.js?v=20261222-arrive3";

document.documentElement.classList.add("js");

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
// On a slow connection this script can arrive after the page's safety timer switched motion off; it is safe to turn it back on now.
if (!reducedMotion) document.documentElement.classList.add("motion");
const header = document.querySelector("[data-header]");
const navToggle = document.querySelector(".nav-toggle");
const navigation = document.getElementById("site-nav");

document.querySelectorAll("[data-year]").forEach((item) => {
  item.textContent = new Date().getFullYear();
});

function closeNavigation() {
  navToggle?.setAttribute("aria-expanded", "false");
  navToggle?.setAttribute("aria-label", "Open navigation");
  navigation?.classList.remove("is-open");
  document.body.classList.remove("nav-open");
}

navToggle?.addEventListener("click", () => {
  const opening = navToggle.getAttribute("aria-expanded") !== "true";
  navToggle.setAttribute("aria-expanded", String(opening));
  navToggle.setAttribute("aria-label", opening ? "Close navigation" : "Open navigation");
  navigation?.classList.toggle("is-open", opening);
  document.body.classList.toggle("nav-open", opening);
});

navigation?.querySelectorAll("a").forEach((link) => link.addEventListener("click", closeNavigation));

window.matchMedia("(min-width: 721px)").addEventListener("change", (event) => {
  if (event.matches) closeNavigation();
});

document.addEventListener("keydown", (event) => {
  if (navToggle?.getAttribute("aria-expanded") !== "true") return;
  const navLinks = Array.from(navigation.querySelectorAll("a"));
  const lastLink = navLinks.at(-1);
  if (event.key === "Escape") navToggle.focus();
  if (event.key !== "Tab") return;
  if (event.shiftKey && document.activeElement === navToggle) {
    event.preventDefault();
    lastLink?.focus();
  } else if (!event.shiftKey && document.activeElement === lastLink) {
    event.preventDefault();
    navToggle.focus();
  }
});

let lastScroll = window.scrollY;
function updateHeader() {
  const y = window.scrollY;
  header?.classList.toggle("is-scrolled", y > 24);
  // Hide while reading down, show on any upward scroll; never while the menu is open.
  const menuOpen = navToggle?.getAttribute("aria-expanded") === "true";
  if (!reducedMotion && !menuOpen && Math.abs(y - lastScroll) > 6) {
    header?.classList.toggle("is-hidden", y > lastScroll && y > 320);
  }
  if (y < 120) header?.classList.remove("is-hidden");
  lastScroll = y;
}

window.addEventListener("scroll", updateHeader, { passive: true });
updateHeader();

// Tell the head bootstrap that motion is wired up, so it keeps html.motion.
window.__motion = true;
const motion = document.documentElement.classList.contains("motion") && !reducedMotion;

// Split section headings into masked words; real text stays in the DOM for assistive tech.
function splitWords(heading) {
  let index = 0;
  const walk = (node) => {
    Array.from(node.childNodes).forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        const parts = child.textContent.split(/(\s+)/);
        const fragment = document.createDocumentFragment();
        parts.forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { fragment.append(part); return; }
          const outer = document.createElement("span");
          const inner = document.createElement("span");
          outer.className = "word";
          inner.style.setProperty("--w", index++);
          inner.textContent = part;
          outer.append(inner);
          fragment.append(outer);
        });
        child.replaceWith(fragment);
      } else if (child.nodeType === Node.ELEMENT_NODE && child.tagName !== "BR" && !child.classList.contains("word")) {
        walk(child);
      }
    });
  };
  walk(heading);
  heading.classList.add("split");
}

if (motion) {
  document.querySelectorAll(".section-head h2, .split-intro h2, .contact-cta h2, .page-hero h1, .case-header h1, .about-hero h1, .next-project strong, .xp-title, .xp-next strong")
    .forEach(splitWords);
  // Stagger siblings that reveal together (cards, tiles, rows).
  document.querySelectorAll(".reveal").forEach((item) => {
    const siblings = Array.from(item.parentElement?.children || []).filter((el) => el.classList.contains("reveal"));
    const position = siblings.indexOf(item);
    if (siblings.length > 1 && position > 0) item.style.setProperty("--stagger", Math.min(position % 4, 3));
  });
}

const revealItems = document.querySelectorAll(".reveal, .split");
if (!motion || !("IntersectionObserver" in window)) {
  revealItems.forEach((item) => item.classList.add("is-visible"));
} else {
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-visible");
      observer.unobserve(entry.target);
    });
  });
  revealItems.forEach((item) => revealObserver.observe(item));
  // Safety net: on reaching the end of the page, show anything still waiting.
  const revealRemaining = () => {
    if (window.innerHeight + window.scrollY < document.documentElement.scrollHeight - 40) return;
    revealItems.forEach((item) => item.classList.add("is-visible"));
    window.removeEventListener("scroll", revealRemaining);
  };
  window.addEventListener("scroll", revealRemaining, { passive: true });
}

// Career ledger: a playhead sweeps 2019 -> Now and lights each role (Replay regrows the bars); afterwards the pointer scrubs time.
const whChart = document.querySelector("[data-company-strip] .wh-chart");
if (whChart && motion && "IntersectionObserver" in window) {
  const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  const span = +whChart.dataset.span, y0 = +whChart.dataset.y0;
  const rows = [...whChart.querySelectorAll(".wh-row")].map((el) => ({
    el, bar: el.querySelector(".wh-bar"),
    s: parseFloat(el.style.getPropertyValue("--s")), e: parseFloat(el.style.getPropertyValue("--e")),
  }));
  rows.forEach((r) => { r.a = Math.round(r.s * span); r.b = Math.round(r.e * span); });
  const bars = [...whChart.querySelectorAll(".wh-load-bars i")];
  const play = whChart.querySelector(".wh-play"), line = play.querySelector(".wh-play-line"), chip = play.querySelector(".wh-play-chip");
  const cover = whChart.querySelector(".wh-load-cover"), strip = whChart.querySelector(".wh-load-bars");
  const replay = document.querySelector("[data-company-strip] .wh-replay");
  const cap = spring(0.4);
  whChart.style.setProperty("--wh-cap-ease", cap.easing);
  whChart.style.setProperty("--wh-cap-ms", `${cap.duration}ms`);

  let dragging = false, p = 0, v = 0, target = 1, mode = "idle", t0 = 0, frame = 0, last = 0, tl = 0, tw = 1, cw = 1, month = -1, chipW = 0, grow = false;
  const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const measure = () => {
    const box = whChart.getBoundingClientRect(), bar = strip.getBoundingClientRect();
    tl = bar.left - box.left; tw = bar.width; cw = box.width;
  };
  new ResizeObserver(measure).observe(whChart);
  measure();
  // Complete and at rest until the playhead starts, so the rows are never blank as they scroll in.
  whChart.classList.add("is-in", "is-rest");
  line.style.transform = `translate3d(${tl.toFixed(1)}px, 0, 0)`;

  const render = (sweeping) => {
    const x = tl + p * tw;
    line.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
    const idx = Math.min(Math.floor(p * span), span - 1);
    if (idx !== month) {
      month = idx;
      let active = 0;
      rows.forEach((r) => { const on = r.a <= idx && idx < r.b; r.on = on; if (on) active += 1; });
      chip.textContent = `${MONTHS[idx % 12]} ${y0 + Math.floor(idx / 12)} · ${active} ${active === 1 ? "ROLE" : "ROLES"}`;
      chipW = chip.offsetWidth;
      rows.forEach((r) => { r.el.classList.toggle("is-live", r.on); r.el.classList.toggle("is-off", !r.on); });
      bars.forEach((b, i) => b.classList.toggle("is-cur", i === idx));
    }
    chip.style.transform = `translate3d(${clamp(x - chipW / 2, 0, cw - chipW).toFixed(1)}px, 0, 0)`;
    if (sweeping) {
      cover.style.transform = `translate3d(${(p * 100).toFixed(2)}%, 0, 0)`;
      rows.forEach((r) => {
        if (p >= r.s) r.el.classList.add("is-seen");
        r.bar.style.transform = `scaleX(${clamp((p - r.s) / Math.max(r.e - r.s, 0.001)).toFixed(3)})`;
      });
    }
  };

  const settle = () => {
    mode = "rest"; cancelAnimationFrame(frame);
    whChart.classList.remove("is-scrub"); whChart.classList.add("is-rest");
    rows.forEach((r) => r.el.classList.remove("is-live", "is-off")); bars.forEach((b) => b.classList.remove("is-cur")); month = -1;
  };
  const finishSweep = () => {
    rows.forEach((r) => { r.el.classList.add("is-seen"); r.bar.style.transform = ""; });
    cover.style.transform = "";
    whChart.classList.remove("is-sweep"); whChart.classList.add("is-in");
  };
  const tick = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (mode === "sweep") {
      p = ease(clamp((now - t0) / 3000));
      render(grow);
      if (p >= 1) { finishSweep(); p = 1; v = 0; render(false); mode = "hold"; t0 = now; }
    } else if (mode === "hold") {
      if (now - t0 > 900) { settle(); return; }
    } else {
      // Fixed small steps keep the spring stable even when frames are slow.
      for (let left = dt; left > 0; left -= 1 / 120) [p, v] = springStep(p, v, target, 0.2, Math.min(left, 1 / 120));
      if (!Number.isFinite(p)) { p = target; v = 0; }
      p = clamp(p);
      render(false);
      if (mode === "release" && Math.abs(p - 1) < 0.0015 && Math.abs(v) < 0.02) { p = 1; render(false); settle(); return; }
    }
    frame = requestAnimationFrame(tick);
  };
  const start = (nextMode) => { mode = nextMode; last = performance.now(); cancelAnimationFrame(frame); frame = requestAnimationFrame(tick); };

  const runSweep = (regrow) => {
    grow = regrow;
    whChart.classList.remove("is-rest", "is-scrub");
    rows.forEach((r) => r.el.classList.remove("is-live", "is-off"));
    if (grow) {
      whChart.classList.add("is-reset", "is-sweep"); whChart.classList.remove("is-in");
      rows.forEach((r) => { r.el.classList.remove("is-seen"); r.bar.style.transform = "scaleX(0)"; });
      void whChart.offsetWidth; whChart.classList.remove("is-reset");
    }
    p = 0; v = 0; month = -1; t0 = performance.now(); render(grow); start("sweep");
  };
  const scrubTo = (clientX) => {
    if (mode === "sweep") { finishSweep(); mode = "idle"; }
    const box = whChart.getBoundingClientRect();
    target = clamp((clientX - box.left - tl) / tw);
    whChart.classList.add("is-scrub"); whChart.classList.remove("is-rest");
    if (mode !== "scrub") { if (mode === "rest" || mode === "hold") { p = 1; v = 0; } start("scrub"); }
  };
  const release = () => {
    if (mode !== "scrub") return;
    target = 1; mode = "release"; whChart.classList.remove("is-scrub");
  };

  whChart.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || dragging) return;
    const box = whChart.getBoundingClientRect(), x = event.clientX - box.left;
    if (x >= tl - 6 && x <= tl + tw + 6) scrubTo(event.clientX); else release();
  });
  whChart.addEventListener("pointerleave", () => { if (!dragging) release(); });
  whChart.querySelectorAll(".wh-axis, .wh-load").forEach((zone) => {
    zone.addEventListener("pointerdown", (event) => { dragging = true; try { zone.setPointerCapture(event.pointerId); } catch { /* synthetic or ended pointer */ } scrubTo(event.clientX); });
    zone.addEventListener("pointermove", (event) => { if (dragging) scrubTo(event.clientX); });
    const end = () => { if (!dragging) return; dragging = false; release(); };
    zone.addEventListener("pointerup", end); zone.addEventListener("pointercancel", end);
  });

  new IntersectionObserver(([entry]) => whChart.classList.toggle("is-onscreen", entry.isIntersecting)).observe(whChart);
  new IntersectionObserver(([entry], observer) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    if (mode === "idle") runSweep(false);
  }, { threshold: 0.3 }).observe(whChart);
  if (replay) { replay.hidden = false; replay.addEventListener("click", () => runSweep(true)); }
} else whChart?.classList.add("is-in");

const filterButtons = document.querySelectorAll("[data-filter]");
const projectCards = document.querySelectorAll("[data-project]");
const emptyFilter = document.querySelector("[data-empty-filter]");

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const filter = button.dataset.filter;
    let visible = 0;

    filterButtons.forEach((candidate) => {
      const active = candidate === button;
      candidate.classList.toggle("is-active", active);
      candidate.setAttribute("aria-pressed", String(active));
    });

    projectCards.forEach((card) => {
      const matches = filter === "all" || card.dataset.category.split(" ").includes(filter);
      card.hidden = !matches;
      if (matches) visible += 1;
    });

    if (emptyFilter) emptyFilter.hidden = visible !== 0;
  });
});

const notes = Array.from(document.querySelectorAll("[data-note]"));
const lightbox = document.querySelector("[data-lightbox]");
const lightboxImage = document.querySelector("[data-lightbox-image]");
const lightboxLabel = document.querySelector("[data-lightbox-label]");
const lightboxTitle = document.querySelector("[data-lightbox-title]");
let noteIndex = 0;

function updateLightbox() {
  const note = notes[noteIndex];
  const image = note?.querySelector("img");
  const label = note?.querySelector("small");
  const title = note?.querySelector("strong");
  if (!note || !image || !lightboxImage) return;
  lightboxImage.src = image.src;
  lightboxImage.alt = image.alt;
  if (lightboxLabel) lightboxLabel.textContent = label?.textContent || "";
  if (lightboxTitle) lightboxTitle.textContent = title?.textContent || "";
}

function openLightbox(index) {
  if (!lightbox) return;
  noteIndex = index;
  updateLightbox();
  document.body.classList.add("lightbox-open");
  lightbox.showModal();
}

function closeLightbox() {
  if (!lightbox?.open) return;
  lightbox.close();
  document.body.classList.remove("lightbox-open");
}

function moveLightbox(direction) {
  noteIndex = (noteIndex + direction + notes.length) % notes.length;
  updateLightbox();
}

notes.forEach((note, index) => note.addEventListener("click", () => openLightbox(index)));
document.querySelector("[data-lightbox-close]")?.addEventListener("click", closeLightbox);
document.querySelector("[data-lightbox-prev]")?.addEventListener("click", () => moveLightbox(-1));
document.querySelector("[data-lightbox-next]")?.addEventListener("click", () => moveLightbox(1));

lightbox?.addEventListener("click", (event) => {
  if (event.target === lightbox) closeLightbox();
});
lightbox?.addEventListener("close", () => document.body.classList.remove("lightbox-open"));

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeNavigation();
    closeLightbox();
  }
  if (!lightbox?.open) return;
  if (event.key === "ArrowLeft") moveLightbox(-1);
  if (event.key === "ArrowRight") moveLightbox(1);
});

// Reading progress bar on case studies.
if (motion && document.querySelector(".case-study, .case-header")) {
  const bar = document.createElement("div");
  bar.className = "scroll-progress";
  bar.setAttribute("aria-hidden", "true");
  document.body.append(bar);
  let ticking = false;
  const paint = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? Math.min(window.scrollY / max, 1) : 0})`;
    ticking = false;
  };
  window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(paint); } }, { passive: true });
  paint();
}

// Decorative "View" label that trails the pointer over project imagery.
// Purely visual: every card already shows a visible "View case study" action.
if (motion && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
  const pill = document.createElement("div");
  pill.className = "cursor-pill";
  pill.setAttribute("aria-hidden", "true");
  pill.textContent = "View";
  document.body.append(pill);
  let x = 0, y = 0, px = 0, py = 0, running = false;
  const follow = () => {
    px += (x - px) * 0.2;
    py += (y - py) * 0.2;
    pill.style.translate = `${px}px ${py}px`;
    if (Math.abs(x - px) > 0.3 || Math.abs(y - py) > 0.3) requestAnimationFrame(follow);
    else running = false;
  };
  document.querySelectorAll(".project-card .project-media").forEach((media) => {
    media.addEventListener("pointerenter", (event) => {
      x = px = event.clientX; y = py = event.clientY;
      pill.style.translate = `${px}px ${py}px`;
      pill.classList.add("is-active");
    });
    media.addEventListener("pointerleave", () => pill.classList.remove("is-active"));
  });
  window.addEventListener("pointermove", (event) => {
    x = event.clientX; y = event.clientY;
    if (!running && pill.classList.contains("is-active")) { running = true; requestAnimationFrame(follow); }
  }, { passive: true });
  window.addEventListener("scroll", () => pill.classList.remove("is-active"), { passive: true });
}

// Full-size screenshots: the link opens the image without JavaScript; with it, a dialog.
const zoomTriggers = document.querySelectorAll(".zoom-trigger");
if (zoomTriggers.length && "HTMLDialogElement" in window) {
  const dialog = document.createElement("dialog");
  dialog.className = "zoom-dialog";
  dialog.setAttribute("aria-label", "Full-size screenshot");
  dialog.innerHTML = '<button class="zoom-close" type="button" aria-label="Close full-size screenshot">×</button><figure><img alt=""><figcaption></figcaption></figure>';
  document.body.append(dialog);
  const zoomImage = dialog.querySelector("img");
  const zoomCaption = dialog.querySelector("figcaption");
  let returnFocus = null;
  const closeZoom = () => { if (dialog.open) dialog.close(); };
  dialog.addEventListener("close", () => { document.body.classList.remove("lightbox-open"); returnFocus?.focus(); });
  dialog.addEventListener("click", (event) => { if (event.target === dialog || event.target.closest(".zoom-close")) closeZoom(); });
  zoomTriggers.forEach((trigger) => trigger.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    const source = trigger.querySelector("img");
    returnFocus = trigger;
    zoomImage.src = trigger.href;
    zoomImage.alt = source?.alt || "";
    zoomCaption.textContent = trigger.closest("figure, .case-hero")?.querySelector("figcaption, .kicker")?.textContent || source?.alt || "";
    document.body.classList.add("lightbox-open");
    dialog.showModal();
    dialog.querySelector(".zoom-close").focus();
  }));
}

// Homepage workflow thread: a dot keeps travelling the drawn line, lighting each stop and narrating it.
// One frame loop that only runs while the hero is on screen.
const thread = document.querySelector(".hero-thread");
if (motion && thread) {
  const stages = ["user needs", "business workflows", "software delivery", "launch & adoption"];
  const path = thread.querySelector(".thread-line");
  const dot = thread.querySelector(".thread-dot");
  const length = path.getTotalLength();
  const nodeXs = [48, 300, 900, 1152];
  const nodeT = nodeXs.map((target) => {
    let best = 0, distance = Infinity;
    for (let step = 0; step <= 400; step++) {
      const d = Math.abs(path.getPointAtLength((length * step) / 400).x - target);
      if (d < distance) { distance = d; best = step / 400; }
    }
    return best;
  });
  const nodes = Array.from(thread.querySelectorAll(".thread-node"));
  const labels = Array.from(thread.querySelectorAll(".thread-label"));
  const railItems = Array.from(document.querySelectorAll(".hero-rail li"));
  const railDot = document.querySelector(".rail-dot");
  const phrase = document.querySelector(".hero-narr [data-stage]");
  const start = performance.now() + 3200, duration = 9000; // after the line has drawn
  let current = 0, frame = 0, width = 1, height = 1;
  let railW = 1, railFrac = 0.125;
  const placeRail = () => { if (railDot) railDot.style.translate = `${railFrac * railW}px 0`; }; // transform, not `left`
  const measure = () => { const box = thread.getBoundingClientRect(); width = box.width; height = box.height; railW = railDot?.parentElement?.offsetWidth || 1; placeRail(); };
  new ResizeObserver(measure).observe(thread);
  if (railDot?.parentElement) new ResizeObserver(measure).observe(railDot.parentElement);
  measure();
  const setStage = (index) => {
    if (index === current) return;
    current = index;
    [nodes, labels, railItems].forEach((group) => group.forEach((item, k) => item.classList.toggle("is-on", k === index)));
    phrase?.classList.add("is-out");
    setTimeout(() => { if (phrase) { phrase.textContent = stages[index]; phrase.classList.remove("is-out"); } }, 260);
  };
  nodes[0]?.classList.add("is-on"); labels[0]?.classList.add("is-on");
  const step = (now) => {
    if (now > start) {
      const t = ((now - start) % duration) / duration;
      const point = path.getPointAtLength(t * length);
      dot.style.translate = `${(point.x / 1200) * width}px ${(point.y / 420) * height}px`;
      dot.style.opacity = String(Math.min(1, t * 12, (1 - t) * 12));
      let stage = 0;
      nodeT.forEach((value, k) => { if (t >= value - 0.01) stage = k; });
      setStage(stage);
      let position = 3;
      for (let k = 0; k < 3; k++) if (t < nodeT[k + 1]) { position = k + (t - nodeT[k]) / (nodeT[k + 1] - nodeT[k]); break; }
      railFrac = (12.5 + 25 * Math.max(0, position)) / 100;
      placeRail();
    }
    frame = requestAnimationFrame(step);
  };
  new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frame);
    if (entry.isIntersecting) frame = requestAnimationFrame(step);
  }).observe(thread.parentElement);
}

// Homepage experience chapters: stacked pages, a side index, and animation only where you are.
const chapters = Array.from(document.querySelectorAll(".xp-chapter"));
// Spring easing shared by the page arrival choreography (CSS reads these).
const arrival = spring(0.5);
document.documentElement.style.setProperty("--x-spring", arrival.easing);
document.documentElement.style.setProperty("--x-spring-ms", `${arrival.duration}ms`);
let pager = null;
if (chapters.length) {
  const rail = document.querySelector(".xp-rail");
  if (rail) rail.hidden = false; // the index needs JavaScript, so it only appears with it
  pager = initPager({ chapters, section: document.querySelector(".xp-chapters"), rail, motion, reducedMotion, cardTop });
  loadChapterFonts(chapters, document.querySelector("[data-company-strip] .wh-chart"));
}

// Each role's typefaces are separate files on our own domain; they load only as that chapter nears the
// viewport, so the first screen never waits for (or competes with) fonts that are thousands of pixels away.
function loadChapterFonts(chapters, timeline) {
  const version = new URL(import.meta.url).searchParams.get("v") || "";
  const loaded = new Set();
  const load = (slug) => {
    if (loaded.has(slug)) return;
    loaded.add(slug);
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = `/assets/fonts/chapter-${slug}.css?v=${version}`;
    document.head.append(link);
  };
  if (!("IntersectionObserver" in window)) { chapters.forEach((chapter) => load(chapter.id.replace("xp-", ""))); return; }
  const near = new IntersectionObserver((entries) => entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    load(entry.target.id.replace("xp-", ""));
    near.unobserve(entry.target);
  }), { rootMargin: "150% 0px" });
  chapters.forEach((chapter) => near.observe(chapter));
  // A fast flick outruns that margin, so the rest follow as soon as the page has loaded: before scrolling, not during it.
  if (!navigator.connection?.saveData) {
    const rest = () => chapters.forEach((chapter) => load(chapter.id.replace("xp-", "")));
    if (document.readyState === "complete") rest(); else window.addEventListener("load", rest, { once: true });
  }
  // The timeline's monograms for Headway and Carlos use those chapters' lettering.
  if (timeline) {
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      ["headway", "carlos-thornten"].forEach(load);
      seen.disconnect();
    }, { rootMargin: "150% 0px" });
    seen.observe(timeline);
  }
}

// Links to role cards land exactly where the card settles (cards are sticky, so anchors alone overshoot).
function cardTop(card) {
  let top = card.parentElement.getBoundingClientRect().top + window.scrollY;
  for (let node = card.parentElement.firstElementChild; node && node !== card; node = node.nextElementSibling) {
    if (getComputedStyle(node).position !== "absolute" && getComputedStyle(node).position !== "fixed") top += node.offsetHeight;
  }
  return top;
}
document.querySelectorAll('a[href^="#xp-"]').forEach((link) => link.addEventListener("click", (event) => {
  const card = document.getElementById(link.getAttribute("href").slice(1));
  if (!card) return;
  event.preventDefault();
  const stacked = getComputedStyle(card).position === "sticky";
  // On the desktop page stack the pager springs there; otherwise a plain smooth scroll.
  if (!(pager && chapters.includes(card) && pager.goTo(chapters.indexOf(card), link.getAttribute("href")))) {
    window.scrollTo({ top: cardTop(card) - (stacked ? 0 : 80), behavior: reducedMotion ? "auto" : "smooth" });
    history.replaceState(null, "", link.getAttribute("href"));
  }
  // Keyboard users continue inside the chapter they jumped to.
  if (link.closest(".wh-list")) card.querySelector(".xp-card-link")?.focus({ preventScroll: true });
}));

initGraphics(motion);

// Cache the site on this device: repeat visits skip the network (GitHub Pages only allows 10 minutes of caching).
if ("serviceWorker" in navigator && window.isSecureContext) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch(() => {}));
}
