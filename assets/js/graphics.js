// Signature graphics on the experience pages and homepage chapters.
// Each graphic is complete at rest (scripts/experience_graphics.py); this file adds its
// story beats when motion is allowed. Shared rules (docs/experience-motion-plan.md):
// animate transform and opacity only, move on critically damped springs, and run only
// while the graphic is on screen, its homepage chapter is active and the tab is visible.

// ---------- Shared helpers ----------

// Spring presets: every move on the site uses one of these (response = roughly how quickly it
// arrives, in seconds; all critically damped, so nothing overshoots and an interruption
// continues from the current value and speed).
export const SPRINGS = { snappy: 0.4, smooth: 0.55, gentle: 0.75, heavy: 1.1 };
const response = (r) => (typeof r === "string" ? SPRINGS[r] : r);

const springCache = new Map();
// A critically damped spring as a WAAPI easing, from a preset name or a response in seconds.
export function spring(name = "smooth") {
  const r = response(name);
  if (springCache.has(r)) return springCache.get(r);
  const omega = (2 * Math.PI) / r;
  const duration = 9.2 / omega; // settles to within 0.1%
  const points = [];
  for (let i = 0; i <= 40; i += 1) {
    const t = (i / 40) * duration;
    points.push(i === 40 ? "1" : (1 - (1 + omega * t) * Math.exp(-omega * t)).toFixed(4));
  }
  const linear = `linear(${points.join(", ")})`;
  const supported = window.CSS?.supports?.("animation-timing-function", linear);
  const value = { easing: supported ? linear : "cubic-bezier(.2, .9, .25, 1)", duration: Math.round(duration * 1000) };
  springCache.set(r, value);
  return value;
}

// Move a value toward a target like a critically damped spring (for frame loops).
export function follow(value, velocity, target, name, dt) {
  const omega = (2 * Math.PI) / response(name);
  const next = velocity + (omega * omega * (target - value) - 2 * omega * velocity) * dt;
  return [value + next * dt, next];
}

// ---------- One clock ----------
// Every graphic's timing runs on ONE requestAnimationFrame loop: delta-time maths (so speed is
// the same at 60, 90 or 120 Hz), timers that wait while the tab is hidden, and no polling
// timers. The loop sleeps when nothing is on screen; one 250 ms check wakes it.
const frameClock = (() => {
  const subs = new Set(); // { awake(): boolean, step(dt): boolean (true = needs the next frame) }
  let timers = [];
  let raf = 0;
  let prev = 0;
  let now = 0; // clock time in ms; advances only while the loop runs
  let ids = 0;
  const loop = (stamp) => {
    const real = prev ? stamp - prev : 16.7;
    prev = stamp;
    const dt = Math.min(0.05, real / 1000);
    now += Math.min(250, real);
    if (timers.length) {
      const due = timers.filter((timer) => timer.at <= now);
      if (due.length) {
        timers = timers.filter((timer) => timer.at > now);
        due.sort((x, y) => x.at - y.at).forEach((timer) => { try { timer.fn(); } catch (error) { console.error(error); } });
      }
    }
    let busy = timers.length > 0;
    subs.forEach((sub) => { if (sub.step(dt)) busy = true; });
    if (busy) raf = requestAnimationFrame(loop);
    else { raf = 0; prev = 0; }
  };
  const start = () => { if (!raf && !document.hidden) raf = requestAnimationFrame(loop); };
  setInterval(() => { if (!raf && !document.hidden) subs.forEach((sub) => { if (!raf && sub.awake()) start(); }); }, 250);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { prev = 0; if (timers.length) start(); } });
  return {
    add: (sub) => { subs.add(sub); },
    later: (fn, ms = 0) => { const id = ++ids; timers.push({ id, at: now + ms, fn }); start(); return id; },
    cancel: (id) => { timers = timers.filter((timer) => timer.id !== id); },
    wake: start,
  };
})();
const later = frameClock.later;
const cancelLater = frameClock.cancel;

const isCssAnimation = (a) => window.CSSAnimation && a instanceof CSSAnimation;

function watch(root) {
  const chapter = root.closest(".xp-chapter");
  const state = { inView: false, hovering: false };
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => { state.inView = entry.isIntersecting; }, { threshold: 0.2 }).observe(root);
  } else {
    state.inView = true;
  }
  return {
    state,
    active: () => state.inView && !document.hidden && !chapter?.classList.contains("is-paused"),
    // One-off CSS entrances still playing (or paused off screen) inside the graphic.
    entering: () => root.getAnimations({ subtree: true }).some((a) => isCssAnimation(a) && a.effect?.getTiming().iterations !== Infinity && a.playState !== "finished"),
  };
}

// Call `beat` every `interval` ms of visible time, after the entrance has finished.
function onBeats(root, { interval, first = interval / 2, pauseOnHover = false, beat }) {
  const w = watch(root);
  if (pauseOnHover) {
    root.addEventListener("pointerenter", (event) => { if (event.pointerType === "mouse") w.state.hovering = true; });
    root.addEventListener("pointerleave", () => { w.state.hovering = false; });
  }
  let waited = interval - first;
  let check = 0;
  let entering = false;
  frameClock.add({
    awake: () => w.active(),
    step: (dt) => {
      if (!w.active()) { waited = Math.min(waited, interval - 600); check = 0; return false; }
      check -= dt * 1000;
      if (check <= 0) { check = 100; entering = w.entering(); } // the costly check runs every 100 ms, not every frame
      if (w.state.hovering || entering) { waited = Math.min(waited, interval - 600); return true; }
      waited += dt * 1000;
      if (waited >= interval) { waited = 0; beat(); }
      return true;
    },
  });
}

// Run `tick(dt, active)` every frame while the graphic is active. Returning true keeps
// it running after the graphic goes inactive (to ease down to a stop).
function onFrames(root, tick) {
  const w = watch(root);
  let keep = false;
  frameClock.add({
    awake: () => w.active(),
    step: (dt) => {
      const active = w.active();
      if (!active && !keep) return false;
      keep = tick(dt, active);
      return active || keep;
    },
  });
}

// Cross-fade an element's text.
function swapText(el, text, { delay = 0 } = {}) {
  if (!el || el.textContent === text) return;
  el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, delay, easing: "ease-in", fill: "forwards" }).finished.then((fade) => {
    el.textContent = text;
    fade.cancel();
    el.animate([{ opacity: 0, transform: "translateY(3px)" }, { opacity: 1, transform: "none" }], { duration: 280, easing: "cubic-bezier(.2, .8, .2, 1)" });
  }).catch(() => {});
}

function countUp(el, from, to, { duration = 2400, delay = 0, suffix = "" } = {}) {
  const format = (n) => `${Math.round(n).toLocaleString("en-US")}${suffix}`;
  el.textContent = format(from);
  later(() => {
    const start = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = p === 1 ? 1 : 1 - 2 ** (-10 * p);
      el.textContent = format(from + (to - from) * eased);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, delay);
}

const pad = (n) => String(n).padStart(2, "0");

// ---------- Future Quest: the student journey ----------

function journey(root) {
  const steps = JSON.parse(root.dataset.journey);
  const last = steps.length - 1;
  const ghost = root.querySelector(".g-route-ghost");
  const lines = [root.querySelector(".g-route"), root.querySelector(".g-route-glow")];
  const student = root.querySelector(".g-student");
  const body = root.querySelector(".g-student-body");
  const stops = Array.from(root.querySelectorAll(".g-stop"));
  const chips = Array.from(root.querySelectorAll(".g-stopchip"));
  const bars = Array.from(root.querySelectorAll(".g-screen-bar i"));
  const ripple = root.querySelector(".g-ripple");
  const sparks = Array.from(root.querySelectorAll(".g-sparks circle"));
  const screen = { step: root.querySelector(".g-screen-step"), title: root.querySelector(".g-screen-title") };
  const total = ghost.getTotalLength();
  const points = stops.map((stop) => {
    const [x, y] = stop.parentNode.getAttribute("transform").match(/[\d.]+/g).map(Number);
    return { x, y };
  });
  // Distance along the route closest to each stop.
  const stopAt = points.map(({ x, y }, i) => {
    if (i === 0) return 0;
    if (i === last) return total;
    let best = 0;
    let bestDistance = Infinity;
    for (let l = 0; l <= total; l += 2) {
      const p = ghost.getPointAtLength(l);
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < bestDistance) { bestDistance = d; best = l; }
    }
    return best;
  });
  const at = (l) => { const p = ghost.getPointAtLength(l); return `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`; };
  const travel = spring("gentle");
  const settle = spring("snappy");
  let index = 0;

  // Stops and chips before `done` are complete; `now` is the current one (-1: travelling).
  const mark = (done, now) => {
    [stops, chips].forEach((list) => list.forEach((el, k) => {
      el.classList.toggle("is-done", k < done);
      el.classList.toggle("is-now", k === now);
    }));
    bars.forEach((bar, k) => bar.classList.toggle("is-on", k <= Math.max(done - 1, now)));
  };
  const setLine = (l) => lines.forEach((line) => { line.style.strokeDashoffset = String(1 - l / total); });
  const show = (i, delay) => {
    swapText(screen.step, `Step ${i + 1} of ${steps.length}`, { delay });
    swapText(screen.title, steps[i].title, { delay });
  };
  const burst = () => sparks.forEach((spark, k) => {
    const angle = (k / sparks.length) * Math.PI * 2;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    spark.animate([
      { transform: `translate(${dx * 14}px, ${dy * 14}px) scale(1)`, opacity: 1 },
      { transform: `translate(${dx * 44}px, ${dy * 44}px) scale(.2)`, opacity: 0 },
    ], { duration: 820, delay: (k % 2) * 70, easing: "cubic-bezier(.15, .8, .25, 1)" });
  });
  const arrive = (i) => {
    mark(i, i);
    chips[i].animate([{ scale: 0.9 }, { scale: 1 }], { duration: settle.duration, easing: settle.easing });
    stops[i].animate([{ transform: "scale(1)" }, { transform: "scale(1.35)", offset: 0.3 }, { transform: "scale(1)" }], { duration: 620, easing: "cubic-bezier(.3, .7, .4, 1)" });
    bars[i]?.firstElementChild?.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: settle.duration, easing: settle.easing });
    ripple.setAttribute("cx", points[i].x);
    ripple.setAttribute("cy", points[i].y);
    ripple.animate([{ transform: "scale(1)", opacity: 0.6 }, { transform: "scale(3.4)", opacity: 0 }], { duration: 950, easing: "cubic-bezier(.2, .8, .2, 1)" });
    if (i === last) burst();
  };

  root.classList.add("is-live");
  student.style.transform = at(0);
  setLine(0);
  mark(0, 0);
  screen.step.textContent = `Step 1 of ${steps.length}`;
  screen.title.textContent = steps[0].title;

  onBeats(root, { interval: 2600, first: 1000, beat: () => {
    if (index === last) {
      // Journey complete: fade the student and route, then the next student starts at Discover.
      const fade = { duration: 420, easing: "ease-in", fill: "forwards" };
      student.animate([{ opacity: 1 }, { opacity: 0 }], fade);
      lines.map((line) => line.animate([{ opacity: getComputedStyle(line).opacity }, { opacity: 0 }], fade))[0].finished.then(() => {
        index = 0;
        [student, ...lines].forEach((el) => el.getAnimations().forEach((a) => a.cancel()));
        student.style.transform = at(0);
        setLine(0);
        mark(0, 0);
        student.animate([{ opacity: 0, transform: `${at(0)} scale(.6)` }, { opacity: 1, transform: at(0) }], { duration: settle.duration, easing: settle.easing });
        chips.forEach((chip, k) => chip.animate([{ opacity: 0.35, scale: 0.94 }, { opacity: 1, scale: 1 }], { duration: 500, delay: k * 70, easing: "cubic-bezier(.2, .8, .2, 1)", fill: "backwards" }));
        bars[0]?.firstElementChild?.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: settle.duration, easing: settle.easing });
        show(0, 0);
      }).catch(() => {});
      return;
    }
    const from = stopAt[index];
    const to = stopAt[index + 1];
    const frames = [];
    for (let k = 0; k <= 30; k += 1) frames.push({ transform: at(from + ((to - from) * k) / 30) });
    student.animate(frames, { duration: travel.duration, easing: travel.easing });
    body.animate([{ transform: "scale(1)" }, { transform: "scale(1.22)", offset: 0.35 }, { transform: "scale(1)" }], { duration: travel.duration * 0.75, easing: "ease-in-out" });
    lines.forEach((line) => line.animate([{ strokeDashoffset: 1 - from / total }, { strokeDashoffset: 1 - to / total }], { duration: travel.duration, easing: travel.easing }));
    mark(index + 1, -1); // leaving: this stop is done, the next is not reached yet
    index += 1;
    student.style.transform = at(to);
    setLine(to);
    const reached = index;
    const arrival = travel.duration * 0.55;
    later(() => arrive(reached), arrival);
    show(reached, arrival - 140);
  } });
}

// ---------- Pinnacle AI: the multi-branch CRM ----------

function ledger(root) {
  const data = JSON.parse(root.dataset.ledger);
  const side = root.querySelector(".g-side");
  const pill = root.querySelector(".g-side-pill");
  const mods = Array.from(root.querySelectorAll(".g-mod"));
  const main = root.querySelector(".g-main");
  const token = root.querySelector(".g-transfer");
  const log = root.querySelector(".g-log");
  const rows = {};
  const levels = {};
  root.querySelectorAll(".g-branch").forEach((row) => {
    rows[row.dataset.loc] = row;
    levels[row.dataset.loc] = Number(row.querySelector("output").textContent);
  });
  const move = spring("smooth");
  let current = mods.find((m) => m.classList.contains("is-on")) || mods[0];
  let pillAt = null;
  let beat = 0;

  const placePill = (mod, animate) => {
    // The pill is moved AND resized with transform only (no width/height animation).
    const to = { x: mod.offsetLeft, y: mod.offsetTop, w: mod.offsetWidth, h: mod.offsetHeight };
    pill.style.width = `${to.w}px`;
    pill.style.height = `${to.h}px`;
    const at = (box) => `translate(${box.x}px, ${box.y}px) scale(${box.w / to.w}, ${box.h / to.h})`;
    pill.style.transform = at(to);
    if (animate && pillAt) pill.animate([{ transform: at(pillAt) }, { transform: at(to) }], { duration: move.duration, easing: move.easing });
    pillAt = to;
    current = mod;
    mods.forEach((m) => m.classList.toggle("is-on", m === mod));
    // Phone layout: the module list scrolls sideways, so keep the active one in view.
    if (side.scrollWidth > side.clientWidth + 1) side.scrollTo({ left: Math.max(0, mod.offsetLeft - 10), behavior: animate ? "smooth" : "auto" });
  };

  const setLevel = (key, value, delay) => {
    const row = rows[key];
    const bar = row.querySelector(".g-level b");
    const out = row.querySelector("output");
    const from = levels[key];
    levels[key] = value;
    bar.style.setProperty("--w", String(value / data.max));
    bar.animate([{ transform: `scaleX(${from / data.max})` }, { transform: `scaleX(${value / data.max})` }], { duration: move.duration, delay, easing: move.easing, fill: "backwards" });
    later(() => {
      countUp(out, from, value, { duration: 700 });
      row.classList.add("is-hit");
      later(() => row.classList.remove("is-hit"), 900);
    }, delay);
  };

  // Where a branch's stock bar currently ends, relative to the main panel.
  const barEnd = (key) => {
    const level = rows[key].querySelector(".g-level").getBoundingClientRect();
    const box = main.getBoundingClientRect();
    return { x: level.left - box.left + level.width * (levels[key] / data.max), y: level.top - box.top + level.height / 2 };
  };

  const addLog = (entry, delay) => {
    const items = Array.from(log.children);
    const before = new Map(items.map((li) => [li, li.getBoundingClientRect()]));
    const li = document.createElement("li");
    li.style.animation = "none";
    li.innerHTML = "<i></i><span></span>";
    li.querySelector("span").textContent = entry.text;
    log.prepend(li);
    items.forEach((item) => {
      const dy = before.get(item).top - item.getBoundingClientRect().top;
      if (dy) item.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: move.duration, delay, easing: move.easing, fill: "backwards" });
    });
    li.animate([{ opacity: 0, transform: "translateY(-10px) scale(.98)" }, { opacity: 1, transform: "none" }], { duration: move.duration, delay, easing: move.easing, fill: "backwards" });
    const oldest = log.children[3];
    if (oldest) oldest.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, delay, fill: "forwards" }).finished.then(() => oldest.remove()).catch(() => oldest.remove());
  };

  root.classList.add("is-live");
  requestAnimationFrame(() => placePill(current, false));
  window.addEventListener("resize", () => placePill(current, false));

  onBeats(root, { interval: 2500, first: 900, pauseOnHover: true, beat: () => {
    const entry = data.beats[beat % data.beats.length];
    beat += 1;
    placePill(mods.find((m) => m.textContent === entry.module) || current, true);
    const start = 260;
    if (entry.from) {
      // A transfer: the token carries stock from one location's bar to the other's.
      const a = barEnd(entry.from);
      const b = barEnd(entry.to);
      const mid = { x: Math.max(a.x, b.x) + 36, y: (a.y + b.y) / 2 };
      token.animate([
        { opacity: 0, transform: `translate(${a.x}px, ${a.y}px) scale(.5)` },
        { opacity: 1, transform: `translate(${a.x}px, ${a.y}px) scale(1)`, offset: 0.14 },
        { opacity: 1, transform: `translate(${mid.x}px, ${mid.y}px) scale(1.1)`, offset: 0.5 },
        { opacity: 1, transform: `translate(${b.x}px, ${b.y}px) scale(1)`, offset: 0.86 },
        { opacity: 0, transform: `translate(${b.x}px, ${b.y}px) scale(.5)` },
      ], { duration: 1150, delay: start, easing: "cubic-bezier(.45, 0, .25, 1)" });
      setLevel(entry.from, levels[entry.from] + entry.change[entry.from], start + 80);
      setLevel(entry.to, levels[entry.to] + entry.change[entry.to], start + 900);
      addLog(entry, start + 900);
    } else {
      Object.entries(entry.change).forEach(([key, change]) => setLevel(key, levels[key] + change, start));
      addLog(entry, start + 120);
    }
  } });
}

// ---------- Headway: a client's journey on the boarding pass ----------
// See docs/headway-pass-plan.md. Story per client: the plane flies Consultation →
// Admission → Visa → Departure, a split-flap board on the stub announces each stage, and
// on Departure the stamp lands and the stub tears off. Then a fresh pass rises in.

// A split-flap (Solari) board. Each cell steps through the character drum one flap at a
// time until it reaches its target, so cells land at different moments; the last flap
// settles with a small bounce.
const DRUM = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789+";
function flapBoard(el) {
  const PERIOD = 64;
  const cells = Array.from(el.querySelectorAll(".g-flap"), (cell) => ({
    top: cell.querySelector(".g-flap-t"),
    bottom: cell.querySelector(".g-flap-b"),
    fallTop: cell.querySelector(".g-flap-ft"),
    fallBottom: cell.querySelector(".g-flap-fb"),
    ch: cell.querySelector(".g-flap-t").textContent,
    timers: [],
  }));
  const settle = (c) => {
    [c.fallTop, c.fallBottom].forEach((flap) => { flap.getAnimations().forEach((a) => a.cancel()); flap.style.visibility = "hidden"; });
  };
  const flip = (c, next, final) => {
    const current = c.ch;
    settle(c);
    c.ch = next;
    c.top.textContent = next;
    c.bottom.textContent = current;
    c.fallTop.textContent = current;
    c.fallBottom.textContent = next;
    c.fallTop.style.visibility = "visible";
    c.fallBottom.style.visibility = "visible";
    const d = final ? PERIOD * 2.4 : PERIOD;
    // The top half falls (darkening as it turns away), then the bottom half lands.
    c.fallTop.animate([{ transform: "rotateX(0deg)", filter: "brightness(1)" }, { transform: "rotateX(-90deg)", filter: "brightness(.55)" }],
      { duration: d * 0.48, easing: "cubic-bezier(.55, 0, .9, .55)", fill: "forwards" });
    const land = c.fallBottom.animate(final
      ? [{ transform: "rotateX(90deg)", filter: "brightness(1.5)" }, { transform: "rotateX(-14deg)", filter: "brightness(1)", offset: 0.55 }, { transform: "rotateX(6deg)", offset: 0.8 }, { transform: "rotateX(0deg)" }]
      : [{ transform: "rotateX(90deg)", filter: "brightness(1.5)" }, { transform: "rotateX(0deg)", filter: "brightness(1)" }],
    { duration: final ? d * 0.8 : d * 0.5, delay: d * 0.44, easing: "cubic-bezier(.25, .6, .35, 1)", fill: "both" });
    land.finished.then(() => {
      if (c.ch !== next) return;
      c.bottom.textContent = next;
      settle(c);
    }).catch(() => {});
  };
  const target = (text) => text.toUpperCase().padEnd(cells.length).slice(0, cells.length);
  return {
    // Flip to `text`, cascading left to right.
    set(text, { delay = 0 } = {}) {
      const goal = target(text);
      cells.forEach((c, i) => {
        c.timers.forEach(cancelLater);
        c.timers = [];
        const from = Math.max(0, DRUM.indexOf(c.ch));
        const to = Math.max(0, DRUM.indexOf(goal[i]));
        if (from === to) return;
        let path = [];
        for (let k = from; k !== to;) { k = (k + 1) % DRUM.length; path.push(DRUM[k]); }
        // A real drum turns through every character; keep it brisk by sampling at most 9.
        if (path.length > 9) path = Array.from({ length: 9 }, (_, j) => path[Math.round(((j + 1) * path.length) / 9) - 1]);
        const start = delay + i * 36;
        path.forEach((ch, j) => {
          c.timers.push(later(() => flip(c, ch, j === path.length - 1), start + j * PERIOD));
        });
      });
    },
    // Show `text` at once.
    jump(text) {
      const goal = target(text);
      cells.forEach((c, i) => {
        c.timers.forEach(cancelLater);
        c.timers = [];
        settle(c);
        c.ch = goal[i];
        c.top.textContent = goal[i];
        c.bottom.textContent = goal[i];
      });
    },
  };
}

// Flight progress: a slow taxi and take-off, a quick cruise, a gentle landing.
const flightEase = (t) => (t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2);

function boarding(root) {
  const SVG = "http://www.w3.org/2000/svg";
  const tilt = root.querySelector(".g-tilt");
  const pass = root.querySelector(".g-pass");
  const main = root.querySelector(".g-pass-main");
  const stub = root.querySelector(".g-stub");
  const track = root.querySelector(".g-trip-line");
  const plane = track.querySelector(".g-trip-plane");
  const icon = plane.querySelector(".g-plane-icon");
  const ghost = track.querySelector(".g-trip-ghost");
  const arcs = track.querySelector(".g-arcs");
  const fill = root.querySelector(".g-plane-fill");
  const glide = root.querySelector(".g-glide");
  const list = root.querySelector(".g-stages");
  const stages = Array.from(list.querySelectorAll("li"));
  const labels = stages.map((li) => li.querySelector("span"));
  const dots = stages.map((li) => li.querySelector("i"));
  const names = labels.map((span) => span.textContent.trim());
  const statuses = JSON.parse(root.dataset.status);
  const word = flapBoard(root.querySelector(".g-board-word"));
  const digit = flapBoard(root.querySelector(".g-board-n"));
  const spoken = root.querySelector(".g-status-sr");
  const routeLine = root.querySelector(".g-route-row .g-plane");
  const routePlane = routeLine.querySelector(".g-plane-icon");
  const routeFill = routeLine.querySelector(".g-route-fill");
  const barcode = root.querySelector(".g-barcode");
  const scan = root.querySelector(".g-scan");
  const stamp = root.querySelector(".g-stamp");
  const narrow = window.matchMedia("(max-width: 720px)");
  // In a homepage chapter the chapter dots sit just right of the pass: tear less far.
  const tight = Boolean(root.closest(".xp-chapter"));
  const last = stages.length - 1;
  const settle = spring("snappy");
  const FLIGHT = 1300;
  let stage = 0;
  let held = false;

  const xFor = (i) => (track.clientWidth * i) / last;
  const parked = (x) => `translate(${x.toFixed(1)}px, 0px) translate(-50%, -50%)`;
  const light = (i) => stages.forEach((li, k) => { li.classList.toggle("is-on", k <= i); li.classList.toggle("is-now", k === i); });

  // ---- Flight paths: one arc per leg, the trail, and the final take-off ----
  const make = (cls, extra = {}) => {
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("class", cls);
    Object.entries(extra).forEach(([k, v]) => path.setAttribute(k, v));
    arcs.appendChild(path);
    return path;
  };
  const legs = Array.from({ length: last }, () => make("g-arc"));
  const takeoffPath = make("g-arc");
  const trail = make("g-arc-trail", { pathLength: "1" });
  const drawPaths = () => {
    const w = track.clientWidth;
    const leg = w / last;
    const lift = Math.min(20, leg * 0.2); // apex height of each hop
    arcs.setAttribute("viewBox", `0 -60 ${w} 80`);
    legs.forEach((path, i) => {
      const a = xFor(i);
      const b = xFor(i + 1);
      path.setAttribute("d", `M ${a} 0 Q ${(a + b) / 2} ${-2 * lift} ${b} 0`);
    });
    const end = xFor(last);
    const room = Math.max(40, Math.min(110, main.clientWidth - (track.offsetLeft + end) - 10));
    takeoffPath.setAttribute("d", `M ${end} 0 C ${end + room * 0.45} 0, ${end + room * 0.8} -8, ${end + room} -52`);
  };

  // Fly the plane along `path`. Samples the path at eased progress so position, heading,
  // altitude (scale), ground shadow and trail all stay in step; runs as WAAPI keyframes.
  const travel = (path, { duration = FLIGHT, ease = flightEase, climb = false, delay = 0 } = {}) => {
    const length = path.getTotalLength();
    const N = 44;
    const planeFrames = [];
    const ghostFrames = [];
    const trailFrames = [];
    let heading = 0;
    for (let k = 0; k <= N; k += 1) {
      const u = ease(k / N);
      const p = path.getPointAtLength(u * length);
      const ahead = path.getPointAtLength(Math.min(length, u * length + 2));
      const behind = path.getPointAtLength(Math.max(0, u * length - 2));
      const tangent = Math.atan2(ahead.y - behind.y, ahead.x - behind.x) * (180 / Math.PI);
      // Altitude: a hop rises and falls; the take-off keeps climbing toward the viewer.
      const altitude = climb ? u : Math.sin(Math.PI * u);
      // Level on the ground, following the curve once airborne.
      heading = tangent * Math.min(1, altitude * 3.5);
      const scale = climb ? 1 + 1.1 * u : 1 + 0.3 * altitude;
      const fade = climb ? Math.max(0, 1 - Math.max(0, (u - 0.55) / 0.45)) : 1;
      planeFrames.push({ transform: `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -50%) rotate(${heading.toFixed(1)}deg) scale(${scale.toFixed(3)})`, opacity: fade });
      ghostFrames.push({
        transform: `translate(${(p.x + 7 * altitude).toFixed(1)}px, ${(5 * altitude).toFixed(1)}px) translate(-50%, -50%) rotate(${heading.toFixed(1)}deg) scale(${(1 - 0.18 * altitude).toFixed(3)})`,
        opacity: (0.28 * Math.min(1, altitude * 2.5) * fade).toFixed(3),
      });
      trailFrames.push({ strokeDashoffset: (1 - u).toFixed(4) });
    }
    const timing = { duration, delay, easing: "linear", fill: "both" };
    trail.setAttribute("d", path.getAttribute("d"));
    trail.getAnimations().forEach((a) => a.cancel());
    trail.style.opacity = "1";
    trail.animate(trailFrames, timing);
    ghost.animate(ghostFrames, timing);
    return plane.animate(planeFrames, timing);
  };
  // When the eased flight is effectively on the ground again.
  const landsAt = (() => { let k = 0; while (flightEase(k / 100) < 0.985) k += 1; return (k / 100) * FLIGHT; })();

  // ---- The ADD → ABROAD marker: overall progress across the trip ----
  // SVG has no offsetWidth; measure the icon once (and again on resize).
  let iconW = 0;
  const measure = () => { iconW = routePlane.getBoundingClientRect().width / (routeLine.getBoundingClientRect().width / routeLine.clientWidth || 1); };
  const routeAt = (p) => `${((p - 0.5) * (routeLine.clientWidth - iconW)).toFixed(1)}px 0`;
  const progress = (p, animate) => {
    const to = { translate: routeAt(p) };
    if (animate) {
      routePlane.animate([{ translate: routePlane.style.translate || routeAt(0) }, to], { duration: FLIGHT, easing: "cubic-bezier(.65, 0, .35, 1)" });
      routeFill.animate([{ transform: routeFill.style.transform || "scaleX(0)" }, { transform: `scaleX(${p})` }], { duration: FLIGHT, easing: "cubic-bezier(.65, 0, .35, 1)" });
    }
    routePlane.style.translate = to.translate;
    routeFill.style.transform = `scaleX(${p})`;
  };

  // One pill glides between labels. Positions come from offsets, not screen rects, so
  // they stay right while the pass is tilted or moving.
  let pill = null;
  const placeGlide = (i, animate) => {
    const span = labels[i];
    const next = { x: list.offsetLeft + span.offsetLeft, y: list.offsetTop + span.offsetTop, w: span.offsetWidth, h: span.offsetHeight };
    glide.style.width = `${next.w}px`;
    glide.style.height = `${next.h}px`;
    glide.style.transform = `translate(${next.x}px, ${next.y}px)`;
    if (animate && pill) {
      glide.animate([
        { transform: `translate(${pill.x}px, ${pill.y}px) scaleX(${(pill.w / next.w).toFixed(3)})` },
        { transform: glide.style.transform },
      ], { duration: settle.duration, easing: settle.easing });
    }
    pill = next;
  };
  const announce = (i, { delay = 0 } = {}) => {
    word.set(statuses[i], { delay });
    digit.set(String(i + 1), { delay });
    spoken.textContent = `Stage ${i + 1} of ${last + 1}: ${names[i]}`;
  };
  const set = (i) => {
    plane.style.transform = parked(xFor(i));
    plane.style.opacity = "1";
    fill.style.transform = `scaleX(${i / last})`;
    light(i);
    placeGlide(i, false);
    legs.forEach((path, k) => path.classList.toggle("is-flown", k < i));
    takeoffPath.classList.remove("is-flown");
    trail.style.opacity = "0";
    progress(i / last, false);
  };
  // The stub scans the pass at every stage.
  const sweep = (delay) => {
    scan.animate([
      { transform: "translateX(-6px)", opacity: 0 },
      { opacity: 1, offset: 0.12 },
      { opacity: 1, offset: 0.88 },
      { transform: `translateX(${barcode.clientWidth + 6}px)`, opacity: 0 },
    ], { duration: 560, delay, easing: "cubic-bezier(.45, 0, .25, 1)" });
    barcode.animate([{ opacity: 1 }, { opacity: 0.72, offset: 0.5 }, { opacity: 1 }], { duration: 560, delay, easing: "ease-in-out" });
  };
  // Once a leg is flown, the hot trail cools into a dotted arc.
  const cool = (path, delay) => later(() => {
    path.classList.add("is-flown");
    trail.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, easing: "ease-out", fill: "forwards" });
  }, delay);

  root.classList.add("is-live");
  measure();
  drawPaths();
  set(0);
  word.jump(statuses[0]);
  digit.jump("1");
  spoken.textContent = `Stage 1 of ${last + 1}: ${names[0]}`;
  stamp.style.opacity = "0";
  const relayout = () => { measure(); drawPaths(); plane.style.transform = parked(xFor(stage)); placeGlide(stage, false); progress(stage / last, false); };
  window.addEventListener("resize", relayout);
  document.fonts?.ready.then(relayout);

  const flyTo = (to) => {
    const from = stage;
    stage = to;
    travel(legs[from]).finished.then(() => {
      plane.getAnimations().forEach((a) => a.cancel());
      plane.style.transform = parked(xFor(to));
    }).catch(() => {});
    plane.style.transform = parked(xFor(to));
    fill.animate([{ transform: `scaleX(${from / last})` }, { transform: `scaleX(${to / last})` }], { duration: FLIGHT, easing: "cubic-bezier(.65, 0, .35, 1)" });
    fill.style.transform = `scaleX(${to / last})`;
    progress(to / last, true);

    later(() => {
      light(to);
      placeGlide(to, true);
      // Touchdown: a small settle on the wheels, and a ring out from the stop.
      icon.animate([{ transform: "scale(1)" }, { transform: "scale(.88)", offset: 0.35 }, { transform: "scale(1)" }], { duration: 360, easing: "ease-out" });
      dots[to].animate([{ transform: "scale(1)" }, { transform: "scale(1.55)", offset: 0.35 }, { transform: "scale(1)" }], { duration: 560, easing: "cubic-bezier(.3, .7, .4, 1)" });
      dots[to].animate([{ transform: "scale(1)", opacity: 0.9 }, { transform: "scale(3.4)", opacity: 0 }], { duration: 900, easing: "cubic-bezier(.2, .7, .3, 1)", pseudoElement: "::after" });
      labels[to].animate([{ transform: "translateY(3px)" }, { transform: "none" }], { duration: settle.duration, easing: settle.easing });
    }, landsAt);
    cool(legs[from], landsAt + 150);
    announce(to, { delay: landsAt - 80 });
    sweep(landsAt);
    if (to === last) depart(landsAt);
  };

  // Departure: the plane takes off out of the pass, the stamp lands, and the stub is torn
  // off along the perforation.
  const depart = (at) => {
    const wheelsUp = at + 380;
    later(() => {
      travel(takeoffPath, { duration: 1150, climb: true, ease: (t) => t ** 2.1 }).finished.then(() => {
        plane.style.opacity = "0";
      }).catch(() => {});
      cool(takeoffPath, 1300);
    }, wheelsUp);
    const land = wheelsUp + 820;
    stamp.style.opacity = "0.9";
    stamp.animate([
      { opacity: 0, transform: "rotate(-28deg) scale(2)", filter: "blur(2px)" },
      { opacity: 0.9, transform: "rotate(-12deg) scale(.93)", filter: "blur(0)", offset: 0.68 },
      { opacity: 0.9, transform: "rotate(-14deg) scale(1)", filter: "blur(0)" },
    ], { duration: 520, delay: land, easing: "cubic-bezier(.3, .7, .4, 1)", fill: "backwards" });
    tilt.animate([{ translate: "0 0" }, { translate: "0 3px", offset: 0.3 }, { translate: "0 0" }], { duration: 380, delay: land + 340, easing: "ease-out" });
    const tear = land + 850;
    const down = narrow.matches;
    main.animate([{ transform: "none" }, { transform: down ? "translateY(-3px)" : "translateX(-4px)", offset: 0.35 }, { transform: "none" }], { duration: 560, delay: tear, easing: "ease-out" });
    stub.animate(down
      ? [{ transform: "none" }, { transform: "translateY(2px) rotate(-.4deg)", offset: 0.22 }, { transform: "translate(6px, 22px) rotate(-2.5deg)" }]
      : [{ transform: "none" }, { transform: "translateX(2px) rotate(.7deg)", offset: 0.22 }, { transform: tight ? "translate(6px, 16px) rotate(2.6deg)" : "translate(24px, 12px) rotate(4.5deg)" }],
    { duration: 950, delay: tear, easing: "cubic-bezier(.2, .8, .2, 1)", fill: "forwards" });
  };

  // The next client: the used pass drops away and a fresh one rises in and settles.
  const nextClient = () => {
    pass.animate([
      { opacity: 1, transform: "none" },
      { opacity: 0, transform: "perspective(1200px) translateY(28px) rotateX(-12deg) scale(.97)" },
    ], { duration: 420, easing: "cubic-bezier(.4, 0, 1, 1)", fill: "forwards" }).finished.then(() => {
      [stub, main, stamp, routePlane, routeFill, fill, plane, ghost, trail, pass].forEach((el) => el.getAnimations().forEach((a) => a.cancel()));
      stage = 0;
      set(0);
      stamp.style.opacity = "0";
      const rise = spring("smooth");
      pass.animate([
        { opacity: 0, transform: "perspective(1200px) translateY(36px) rotateX(18deg) scale(.97)" },
        { opacity: 1, transform: "none" },
      ], { duration: rise.duration, easing: rise.easing });
      // The next plane rolls up to the gate.
      plane.animate([
        { transform: `${parked(-34)} scale(.9)`, opacity: 0 },
        { transform: parked(0), opacity: 1 },
      ], { duration: 900, delay: 200, easing: "cubic-bezier(.2, .8, .3, 1)", fill: "backwards" });
      announce(0, { delay: 320 });
      sweep(520);
    }).catch(() => {});
  };

  onBeats(root, { interval: 2300, first: 900, beat: () => {
    if (stage === last) {
      // Hold the torn pass for one beat, then hand over to the next client.
      if (!held) { held = true; return; }
      held = false;
      nextClient();
      return;
    }
    flyTo(stage + 1);
  } });

  // Pointer tilt (mouse only): the pass leans toward the cursor on a spring, the light
  // follows it and the foil band shifts colour. It settles flat when the pointer leaves.
  // Per frame this writes transform and opacity only, from sizes measured once (no layout reads).
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  const glares = Array.from(pass.querySelectorAll(".g-glare"));
  const foil = pass.querySelector(".g-foil");
  let size = { w: 1, h: 1, stub: 0 };
  const measureTilt = () => { size = { w: pass.offsetWidth, h: pass.offsetHeight, stub: stub.offsetLeft }; };
  measureTilt();
  window.addEventListener("resize", measureTilt);
  const GLARE = 560; // px; the light is one fixed-size spot that is moved, never repainted
  let tx = 0, ty = 0, vx = 0, vy = 0, glow = 0, glowV = 0;
  let aimX = 0, aimY = 0, aimGlow = 0, active = false;
  const clamp = (v) => Math.max(-1, Math.min(1, v));
  frameClock.add({
    awake: () => active,
    step: (dt) => {
      if (!active) return false;
      [tx, vx] = follow(tx, vx, aimX, "snappy", dt);
      [ty, vy] = follow(ty, vy, aimY, "snappy", dt);
      [glow, glowV] = follow(glow, glowV, aimGlow, "snappy", dt);
      tilt.style.transform = `perspective(1400px) rotateX(${(-ty * 5).toFixed(2)}deg) rotateY(${(tx * 7).toFixed(2)}deg)`;
      const px = ((tx + 1) / 2) * size.w - GLARE / 2;
      const py = ((ty + 1) / 2) * size.h - GLARE / 2;
      const o = Math.max(0, glow).toFixed(3);
      glares.forEach((glare, i) => {
        glare.style.setProperty("--gx", `${(i ? px - size.stub : px).toFixed(1)}px`);
        glare.style.setProperty("--gy", `${py.toFixed(1)}px`);
        glare.style.opacity = o;
      });
      if (foil) foil.style.backgroundPosition = `calc(50% + ${(tx * 40).toFixed(2)}%) 0`;
      const moving = Math.abs(aimX - tx) + Math.abs(aimY - ty) + Math.abs(aimGlow - glow) + Math.abs(vx) + Math.abs(vy) + Math.abs(glowV) > 0.002;
      if (!moving) { active = false; if (!aimGlow) tilt.style.transform = ""; }
      return moving;
    },
  });
  root.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse") return;
    const r = root.getBoundingClientRect();
    aimX = clamp(((event.clientX - r.left) / r.width) * 2 - 1);
    aimY = clamp(((event.clientY - r.top) / r.height) * 2 - 1);
    aimGlow = 1;
    active = true;
    frameClock.wake();
  });
  root.addEventListener("pointerleave", () => { aimX = 0; aimY = 0; aimGlow = 0; active = true; frameClock.wake(); });
}

// ---------- Headway archive card: results on a split-flap board ----------
// Steps through the archive's results. The figure flips, the caption cross-fades, and a
// story-style bar fills while each result is shown.
function results(root) {
  const items = JSON.parse(root.dataset.results);
  const figure = flapBoard(root.querySelector(".xp-board-figure"));
  const caption = root.querySelector(".xp-board-caption");
  const count = root.querySelector(".xp-board-count");
  const bars = Array.from(root.querySelectorAll(".xp-board-bars i"));
  const DWELL = 3400;
  let k = 0;
  let started = false;
  const progress = (i) => {
    bars.forEach((bar, j) => {
      bar.getAnimations({ subtree: true }).forEach((a) => a.cancel());
      bar.classList.toggle("is-on", j < i);
    });
    bars[i]?.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: DWELL, easing: "linear", fill: "forwards", pseudoElement: "::after" });
  };
  onBeats(root, { interval: DWELL, first: 500, beat: () => {
    if (!started) { started = true; progress(0); return; }
    k = (k + 1) % items.length;
    figure.set(items[k][0]);
    swapText(caption, items[k][1], { delay: 160 });
    swapText(count, `${k + 1} / ${items.length}`);
    progress(k);
  } });
}

// ---------- Next Level: bands that drift and answer the page's scroll ----------

function marquee(root) {
  const speeds = [34, -52, 22, -40, 28, -30];
  const bands = Array.from(root.querySelectorAll(".g-band-track"), (track, i) => ({ track, x: 0, speed: speeds[i] ?? 30, half: 0 }));
  const measure = () => bands.forEach((band) => { band.half = band.track.scrollWidth / 2; });
  measure();
  window.addEventListener("resize", measure);
  let lastY = window.scrollY;
  let lastTime = performance.now();
  let velocity = 0; // page scroll speed, px/s
  let boost = 0;
  let skew = 0;
  window.addEventListener("scroll", () => {
    const now = performance.now();
    velocity = ((window.scrollY - lastY) / Math.max(16, now - lastTime)) * 1000;
    lastY = window.scrollY;
    lastTime = now;
  }, { passive: true });

  onFrames(root, (dt, active) => {
    if (!active) return false;
    // Scrolling pushes the bands (direction follows the scroll), then they ease back.
    boost += (velocity - boost) * (1 - Math.exp(-dt * 10));
    velocity *= Math.exp(-dt * 4);
    const factor = Math.max(-6, Math.min(9, 1 + boost / 150));
    skew += (Math.max(-7, Math.min(7, -boost * 0.004)) - skew) * (1 - Math.exp(-dt * 8));
    bands.forEach((band) => {
      if (!band.half) return;
      band.x -= band.speed * factor * dt;
      band.x %= band.half;
      if (band.x > 0) band.x -= band.half;
      band.track.style.transform = `translate3d(${band.x.toFixed(2)}px, 0, 0) skewX(${skew.toFixed(2)}deg)`;
    });
    return true;
  });
}

// ---------- EthioBallers: the playbook ----------
// The ball runs the play through the four content themes and scores; the first score starts the
// follower count (20+ to 6,000+). Each pass leaves a lit trail that fades before the next play.

function playbook(root) {
  const legs = Array.from(root.querySelectorAll(".g-route path"));
  const trails = Array.from(root.querySelectorAll(".g-trails path"));
  const nodes = Array.from(root.querySelectorAll(".g-node"));
  const ball = root.querySelector(".g-ball");
  const rim = root.querySelector(".g-rim");
  const tile = root.querySelector(".g-tile-main");
  const counter = tile?.querySelector("b[data-count]");
  const PASS = 760, SHOT = 980;
  const sleep = (ms) => new Promise((resolve) => later(resolve, ms));
  let running = false, scored = false;
  if (counter) counter.textContent = "20+";

  const place = (path, at) => {
    const point = path.getPointAtLength(at);
    ball.style.transform = `translate(${point.x}px, ${point.y}px)`;
  };
  // Fly the ball along a pass, rising a little (as if lofted) at the middle.
  const fly = (path, duration, loft, easing) => {
    const length = path.getTotalLength(), frames = [];
    for (let i = 0; i <= 30; i += 1) {
      const t = i / 30, point = path.getPointAtLength(length * t);
      frames.push({ transform: `translate(${point.x}px, ${point.y}px) scale(${1 + loft * Math.sin(Math.PI * t)})`, offset: t });
    }
    return ball.animate(frames, { duration, easing, fill: "forwards" });
  };
  const ping = (node) => node.querySelector(".g-node-ring").animate(
    [{ transform: "scale(.9)", opacity: 0.7 }, { transform: "scale(2.4)", opacity: 0.001 }], { duration: 760, easing: "cubic-bezier(.2, .7, .3, 1)" });
  const catchBall = (node) => { node.classList.add("is-hit"); ping(node); };

  const score = () => {
    rim.animate([{ transform: "scale(1)" }, { transform: "scale(1.55)" }, { transform: "scale(1)" }], { duration: 620, easing: "cubic-bezier(.2, .9, .25, 1)" });
    tile.classList.add("is-pop");
    later(() => tile.classList.remove("is-pop"), 900);
    if (!scored && counter) {
      scored = true;
      countUp(counter, 20, Number(counter.dataset.count), { duration: 2000, suffix: "+" });
    } else if (counter) {
      counter.animate([{ transform: "scale(1)" }, { transform: "scale(1.05)" }, { transform: "scale(1)" }], { duration: 520, easing: "ease-out" });
    }
  };

  const run = async () => {
    running = true;
    trails.forEach((trail) => trail.getAnimations().forEach((a) => a.cancel()));
    nodes.forEach((node) => node.classList.remove("is-hit"));
    ball.getAnimations().forEach((a) => a.cancel());
    place(legs[0], 0);
    await ball.animate([{ opacity: 0.001 }, { opacity: 1 }], { duration: 280, fill: "forwards" }).finished;
    catchBall(nodes[0]);
    await sleep(340);
    for (let i = 0; i < legs.length; i += 1) {
      const last = i === legs.length - 1, duration = last ? SHOT : PASS;
      nodes[i].classList.remove("is-hit");
      trails[i].animate([{ strokeDashoffset: 1, opacity: 1 }, { strokeDashoffset: 0, opacity: 1 }], { duration, easing: "cubic-bezier(.45, .05, .55, .95)", fill: "forwards" });
      await fly(legs[i], duration, last ? 0.9 : 0.3, last ? "cubic-bezier(.3, .1, .3, 1)" : "cubic-bezier(.45, .05, .55, .95)").finished;
      if (last) score(); else catchBall(nodes[i + 1]);
      await sleep(last ? 1300 : 220);
    }
    await Promise.all([
      ...trails.map((trail) => trail.animate([{ opacity: 1 }, { opacity: 0.001 }], { duration: 500, fill: "forwards" }).finished),
      ball.animate([{ opacity: 1 }, { opacity: 0.001 }], { duration: 400, fill: "forwards" }).finished,
    ]);
    running = false;
  };

  onBeats(root, { interval: 7600, first: 800, beat: () => { if (!running) run().catch(() => { running = false; }); } });
}

// ---------- Bana Records: turntable and now-playing player ----------

// A stand-in for an audio analyser: a 96 BPM groove (kick, snare on 2 and 4, eighth-note
// hats) plus a slow swell. Meters driven by it rise fast and fall slowly, the way level
// meters on real music do, instead of drifting on sine waves.
function groove(t) {
  const beat = (t * 96) / 60;
  const phase = beat % 1;
  const count = Math.floor(beat) % 4;
  const kick = Math.exp(-phase / 0.16) + (count === 3 && phase > 0.5 ? 0.6 * Math.exp(-(phase - 0.5) / 0.14) : 0);
  const snare = count % 2 === 1 ? Math.exp(-phase / 0.26) : 0;
  const hat = Math.exp(-((beat * 2) % 1) / 0.09);
  const swell = 0.5 + 0.25 * Math.sin(t * 0.9) + 0.25 * Math.sin(t * 2.3 + 1);
  const wobble = (i) => 0.08 * Math.sin(t * (11 + i * 3.7) + i * 2.1);
  return [
    0.2 + 0.72 * kick + 0.1 * swell + wobble(0),
    0.22 + 0.32 * kick + 0.42 * snare + 0.14 * swell + wobble(1),
    0.18 + 0.5 * snare + 0.3 * swell + wobble(2),
    0.16 + 0.5 * hat + 0.2 * swell + wobble(3),
  ].map((v) => Math.max(0, Math.min(1, v)) ** 1.5); // expand the range, like a dB scale
}

const clock = (seconds) => `${Math.floor(seconds / 60)}:${pad(Math.floor(seconds % 60))}`;

function record(root) {
  const disc = root.querySelector(".g-disc");
  const arm = root.querySelector(".g-arm");
  const player = root.querySelector(".g-player");
  const tracks = JSON.parse(player.dataset.tracks);
  const covers = Array.from(player.querySelectorAll(".g-np-cover"));
  const art = player.querySelector(".g-np-art");
  const title = player.querySelector(".g-np-title");
  const count = player.querySelector(".g-np-count");
  const meters = Array.from(player.querySelectorAll(".g-np-eq i"));
  const wave = player.querySelector(".g-np-wave");
  const bars = Array.from(wave.querySelectorAll("span"));
  const head = wave.querySelector(".g-np-head-line");
  const elapsedEl = player.querySelector("[data-elapsed]");
  const leftEl = player.querySelector("[data-left]");
  const next = player.querySelector(".g-np-next");
  const swap = spring("smooth");

  let k = Number(player.dataset.now);
  let pos = tracks[k].length * Number(player.dataset.at);
  let angle = 0;
  let rate = 0;
  let rateV = 0;
  let armP = 0;
  let armV = 0;
  let t = 0;
  let played = -1;
  let shown = "";
  let boosted = null;
  let width = wave.clientWidth;
  const levels = meters.map(() => 0);
  if ("ResizeObserver" in window) new ResizeObserver(() => { width = wave.clientWidth; }).observe(wave);
  player.classList.add("is-stopped");

  const changeTrack = () => {
    const before = tracks[k];
    k = (k + 1) % tracks.length;
    pos = 0;
    const track = tracks[k];
    // The skip button takes the press, the way it would if someone tapped it.
    next.animate([{ transform: "scale(1)", background: "#fff0" }, { transform: "scale(.82)", background: "#ffffff2e", offset: 0.3 }, { transform: "scale(1)", background: "#fff0" }], { duration: 460, easing: "ease-out" });
    // Covers swap like a swipe in the mini player: the old one slides off, the new one in.
    const old = covers.find((c) => c.classList.contains("is-on"));
    const fresh = covers[k];
    fresh.classList.add("is-on");
    fresh.animate([{ opacity: 0, transform: "translateX(55%) scale(.96)" }, { opacity: 1, transform: "none" }], { duration: swap.duration, easing: swap.easing });
    if (old && old !== fresh) {
      old.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateX(-45%) scale(.96)" }], { duration: swap.duration * 0.7, easing: swap.easing }).finished
        .then(() => old.classList.remove("is-on")).catch(() => {});
    }
    swapText(title, track.title);
    swapText(count, `${k + 1} / ${tracks.length}`);
    player.style.setProperty("--tint", track.tint);
    // The waveform reshapes to the new song in a quick left-to-right ripple.
    bars.forEach((bar, i) => {
      const from = `scaleY(${before.wave[i]})`;
      const to = `scaleY(${track.wave[i]})`;
      bar.style.transform = to;
      bar.animate([{ transform: from }, { transform: to }], { duration: swap.duration, delay: i * 7, easing: swap.easing, fill: "backwards" });
    });
    played = -1;
  };

  const draw = (dt = 1 / 60) => {
    disc.style.transform = `translateY(-50%) rotate(${angle.toFixed(2)}deg)`;
    arm.style.transform = `rotate(${(-16 + 19 * armP).toFixed(2)}deg)`;
    // Apple Music style: the artwork sits back while paused and comes forward to play.
    art.style.transform = `scale(${(0.86 + 0.14 * Math.min(1, rate)).toFixed(4)})`;

    const bands = groove(t);
    const level = Math.max(0, Math.min(1, rate));
    meters.forEach((meter, i) => {
      const target = bands[i] * level;
      const speed = target > levels[i] ? 0.025 : [0.16, 0.13, 0.11, 0.07][i]; // fast attack, slower release
      levels[i] += (target - levels[i]) * (1 - Math.exp(-dt / speed));
      meter.style.transform = `scaleY(${(0.14 + 0.86 * Math.min(1, levels[i] * 1.15)).toFixed(3)})`;
    });

    const track = tracks[k];
    const p = Math.min(1, pos / track.length);
    const index = Math.min(bars.length - 1, Math.floor(p * bars.length));
    if (index !== played) {
      bars.forEach((bar, i) => bar.classList.toggle("is-played", i < index));
      played = index;
    }
    // The bar under the playhead breathes with the music.
    const bar = bars[index];
    if (boosted && boosted !== bar) boosted.style.scale = "";
    boosted = bar;
    bar.style.scale = `1 ${(1 + 0.3 * level * (levels[0] * 0.6 + levels[2] * 0.4)).toFixed(3)}`;
    head.style.transform = `translateX(${(p * width).toFixed(1)}px)`;

    const label = clock(pos);
    if (label !== shown) {
      shown = label;
      elapsedEl.textContent = label;
      leftEl.textContent = `-${clock(Math.max(0, Math.ceil(track.length - pos)))}`;
    }
  };
  draw();

  // The tonearm swings on first, then the platter spins up to 33⅓ rpm and the song
  // plays. Off screen it all winds down again, like a real deck losing power.
  let playing = false;
  onFrames(root, (dt, active) => {
    if (active !== playing) {
      playing = active;
      player.classList.toggle("is-stopped", !active);
    }
    [armP, armV] = follow(armP, armV, active ? 1 : 0, "gentle", dt);
    [rate, rateV] = follow(rate, rateV, active && armP > 0.85 ? 1 : 0, "heavy", dt);
    const speed = Math.max(0, rate);
    t += dt * speed;
    angle = (angle + speed * 200 * dt) % 360;
    pos += dt * speed;
    if (pos >= tracks[k].length) changeTrack();
    draw(dt);
    return armP > 0.002 || rate > 0.002 || Math.abs(rateV) > 0.002;
  });
}

// ---------- Carlos Thornten: documentary reel ----------

function film(root) {
  const shots = JSON.parse(root.dataset.film);
  const imgs = Array.from(root.querySelectorAll(".g-shot"));
  const lower = root.querySelector(".g-lower");
  const kicker = lower.querySelector("small");
  const title = lower.querySelector("b");
  const scrub = root.querySelector(".g-scrub b");
  const timecode = root.querySelector("[data-timecode]");
  const SHOT = 5.5; // seconds per shot
  const TOTAL = SHOT * imgs.length;
  const CHAPTER = (18 * 60) / imgs.length; // the film runs 18 minutes
  let t = 0;
  let current = 0;
  let started = false;
  const push = (img, i) => img.animate(
    [{ transform: "scale(1.06) translate(0, 0)" }, { transform: `scale(1.17) translate(${i % 2 ? 2 : -2}%, -1.5%)` }],
    { duration: (SHOT + 1.4) * 1000, easing: "cubic-bezier(.25, .1, .25, 1)", fill: "forwards" },
  );
  const cut = (i) => {
    const previous = imgs[current];
    const next = imgs[i];
    current = i;
    previous.style.zIndex = "0";
    next.style.zIndex = "1";
    next.classList.add("is-on");
    push(next, i);
    next.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1100, easing: "ease-in-out" }).finished.then(() => {
      previous.classList.remove("is-on");
      previous.getAnimations().forEach((a) => a.cancel());
    }).catch(() => {});
    lower.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateX(14px)" }], { duration: 320, easing: "ease-in", fill: "forwards" }).finished.then((out) => {
      kicker.textContent = shots[i].kicker;
      title.textContent = shots[i].title;
      out.cancel();
      const enter = spring("smooth");
      lower.animate([{ opacity: 0, transform: "translateX(14px)" }, { opacity: 1, transform: "none" }], { duration: enter.duration, delay: 250, easing: enter.easing, fill: "backwards" });
    }).catch(() => {});
  };

  onFrames(root, (dt, active) => {
    if (!active) return false;
    if (!started) { started = true; push(imgs[0], 0); }
    t = (t + dt) % TOTAL;
    const shot = Math.floor(t / SHOT);
    if (shot !== current) cut(shot);
    if (scrub) scrub.style.transform = `scaleX(${(t / TOTAL).toFixed(4)})`;
    const seconds = shot * CHAPTER + (t - shot * SHOT);
    if (timecode) timecode.textContent = `00:${pad(Math.floor(seconds / 60))}:${pad(Math.floor(seconds) % 60)}:${pad(Math.floor(seconds * 24) % 24)}`;
    return true;
  });
}

// ---------- WSG outreach: reaching each teammate in their language ----------

function network(root) {
  const data = JSON.parse(root.dataset.network);
  const lines = Array.from(root.querySelectorAll("line:not(.g-ring)"));
  const ring = Array.from(root.querySelectorAll("line.g-ring"));
  const nodes = Array.from(root.querySelectorAll(".g-node"));
  const pulse = root.querySelector(".g-pulse");
  const word = root.querySelector(".g-word");
  const task = root.querySelector(".g-net-task");
  const enter = spring("smooth");
  let k = 0;
  const swapWord = ([text, lang], delay) => {
    if (word.textContent === text) return;
    word.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-70%)" }], { duration: 240, delay, easing: "cubic-bezier(.5, 0, .75, 0)", fill: "forwards" }).finished.then((out) => {
      word.textContent = text;
      word.lang = lang;
      out.cancel();
      word.animate([{ opacity: 0, transform: "translateY(70%)" }, { opacity: 1, transform: "none" }], { duration: enter.duration, easing: enter.easing });
    }).catch(() => {});
  };

  onBeats(root, { interval: 1700, first: 800, beat: () => {
    if (k === nodes.length) {
      // Everyone reached: the ring lights up around the team, then it starts again.
      k = 0;
      ring.forEach((line, i) => {
        later(() => line.classList.add("is-hot"), i * 80);
        later(() => line.classList.remove("is-hot"), 1000 + i * 80);
      });
      later(() => nodes.forEach((node) => node.classList.remove("is-on")), 1300);
      swapWord(data.words[0], 0);
      swapText(task, "Community health education, delivered");
      return;
    }
    const index = k;
    const [x, y] = data.nodes[index];
    pulse.animate([
      { opacity: 0, transform: "translate(180px, 170px) scale(.6)" },
      { opacity: 1, transform: "translate(180px, 170px) scale(1)", offset: 0.12 },
      { opacity: 1, transform: `translate(${x}px, ${y}px) scale(1)`, offset: 0.8 },
      { opacity: 0, transform: `translate(${x}px, ${y}px) scale(1.9)` },
    ], { duration: 900, easing: "cubic-bezier(.45, 0, .25, 1)" });
    lines[index].classList.add("is-hot");
    later(() => lines[index].classList.remove("is-hot"), 1100);
    const arrive = 700;
    nodes[index].animate([{ transform: "scale(1)" }, { transform: "scale(1.35)", offset: 0.35 }, { transform: "scale(1)" }], { duration: 560, delay: arrive, easing: "cubic-bezier(.3, .7, .4, 1)" });
    later(() => nodes[index].classList.add("is-on"), arrive);
    swapWord(data.words[index], arrive - 200);
    swapText(task, data.tasks[index], { delay: arrive - 150 });
    k += 1;
  } });
}

// ---------- Start ----------

const ENGINES = [
  [".g-journey[data-journey]", journey],
  [".g-ledger[data-ledger]", ledger],
  [".g-boarding[data-boarding]", boarding],
  [".g-marquee[data-marquee]", marquee],
  [".g-play[data-play]", playbook],
  [".g-record[data-record]", record],
  [".g-film[data-film]", film],
  [".g-network[data-network]", network],
  [".xp-board[data-results]", results],
];

export function initGraphics(motion) {
  if (!motion || !("animate" in Element.prototype)) return;
  ENGINES.forEach(([selector, engine]) => {
    document.querySelectorAll(selector).forEach((root) => {
      try { engine(root); } catch (error) { console.warn("Graphic motion skipped:", selector, error); }
    });
  });
  aquila(motion);
}

// ---------- Eagle Point AI: the Aquila board ----------

function aquila(motion) {
// Aquila board (Eagle Point AI): work is pulled through the pipeline. On each beat the
// oldest delivered project is handed off, every lane's oldest project moves on a stage,
// and a new client project arrives in Intake. Moves use FLIP with a critically damped
// spring (transform/opacity only), cascading from Delivery back to Intake.
const aquilaBoards = document.querySelectorAll(".g-pipeline[data-aquila]");
if (motion && aquilaBoards.length && "animate" in Element.prototype) {
  const aquilaSpring = spring("smooth");
  const CASCADE = 90;

  aquilaBoards.forEach((board) => {
    let stages;
    try { stages = JSON.parse(board.dataset.aquila); } catch { return; }
    const lanes = Array.from(board.querySelectorAll(".g-lane-body"));
    const ticker = board.querySelector(".g-ticker-text");
    if (stages?.length !== 4 || lanes.length !== 4) return;
    // The Octicons a card carries (open issue, completed issue), copied from the markup.
    const icons = Array.from(board.querySelectorAll(".g-card-ref")[0]?.querySelectorAll("svg") || [], (svg) => svg.outerHTML).join("");
    let nextNumber = Math.max(...Array.from(board.querySelectorAll(".g-card"), (card) => Number(card.dataset.n) || 0)) + 1;
    let beat = 0;

    const swapText = (el, text, delay) => {
      if (!el || el.textContent === text) return;
      el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, delay, easing: "ease-in", fill: "forwards" }).finished.then((fade) => {
        el.textContent = text;
        fade.cancel();
        el.animate([{ opacity: 0, transform: "translateY(3px)" }, { opacity: 1, transform: "none" }], { duration: 280, easing: "cubic-bezier(.2, .8, .2, 1)" });
      }).catch(() => {});
    };

    // A project's step and progress follow its stage and its place in the lane
    // (top = just arrived, bottom = further along), so it advances within a stage too.
    const setStage = (card, stage, pos, delay) => {
      swapText(card.querySelector(".g-chip-text"), stages[stage].chip, delay);
      swapText(card.querySelector(".g-card-step"), stages[stage].steps[pos], delay);
      const bar = card.querySelector(".g-card-bar b");
      const from = Number(bar.style.getPropertyValue("--p")) || 0;
      const to = (stage * 2 + pos + 1) / 8;
      if (from === to) return;
      bar.style.setProperty("--p", String(to));
      bar.animate([{ transform: `scaleX(${from})` }, { transform: `scaleX(${to})` }], { duration: aquilaSpring.duration, delay, easing: aquilaSpring.easing, fill: "backwards" });
    };

    const makeCard = (n) => {
      const card = document.createElement("div");
      card.className = "g-card";
      card.dataset.n = String(n);
      card.innerHTML = `<span class="g-card-lift"></span><div class="g-card-in" style="animation:none"><div class="g-card-top"><span class="g-card-ref">${icons}<span class="g-card-id"></span></span><span class="g-chip"><span class="g-chip-text"></span></span></div><p class="g-card-step"></p><span class="g-card-bar"><b></b></span></div>`;
      card.querySelector(".g-card-id").textContent = `aquila #${n}`;
      card.querySelector(".g-chip-text").textContent = stages[0].chip;
      card.querySelector(".g-card-step").textContent = stages[0].steps[0];
      card.querySelector(".g-card-bar b").style.setProperty("--p", "0.125");
      return card;
    };

    const tick = () => {
      // Settle anything still in flight so measurements are true resting positions.
      board.getAnimations({ subtree: true }).forEach((a) => { if (!(window.CSSAnimation && a instanceof CSSAnimation)) a.finish(); });
      const cards = Array.from(board.querySelectorAll(".g-lane-body .g-card"));
      const before = new Map(cards.map((card) => [card, card.getBoundingClientRect()]));
      const boardBox = board.getBoundingClientRect();

      // 1. Hand off the oldest delivered project: it slides out to the right and fades.
      const leaving = lanes[3].lastElementChild;
      if (leaving) {
        const box = before.get(leaving);
        ["--lane", "--lane-text"].forEach((name) => leaving.style.setProperty(name, getComputedStyle(leaving).getPropertyValue(name)));
        leaving.classList.add("is-closed");
        Object.assign(leaving.style, { position: "absolute", left: `${box.left - boardBox.left - board.clientLeft}px`, top: `${box.top - boardBox.top - board.clientTop}px`, width: `${box.width}px`, height: `${box.height}px`, margin: "0" });
        board.append(leaving);
        leaving.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateX(28px) scale(.97)" }], { duration: 420, easing: "cubic-bezier(.4, 0, 1, 1)", fill: "forwards" }).finished.then(() => leaving.remove()).catch(() => leaving.remove());
      }

      // 2. Each lane's oldest project moves on one stage (newest sits on top).
      const movers = [2, 1, 0].map((from) => ({ card: lanes[from].lastElementChild, to: from + 1 })).filter((m) => m.card);
      movers.forEach(({ card, to }) => lanes[to].prepend(card));

      // 3. A new client project arrives in Intake.
      const arriving = makeCard(nextNumber);
      nextNumber = nextNumber >= 99 ? 1 : nextNumber + 1;
      lanes[0].prepend(arriving);

      // FLIP every card still on the board from where it was to where it now sits.
      lanes.forEach((lane, stage) => {
        const delay = (3 - stage) * CASCADE;
        Array.from(lane.children).forEach((card) => {
          const from = before.get(card);
          if (!from) return;
          setStage(card, stage, card === lane.firstElementChild ? 0 : 1, delay + aquilaSpring.duration * 0.3);
          const to = card.getBoundingClientRect();
          const dx = from.left - to.left;
          const dy = from.top - to.top;
          if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
          card.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: aquilaSpring.duration, delay, easing: aquilaSpring.easing, fill: "backwards" });
        });
      });

      // Projects changing stage lift slightly in flight, then settle and update.
      movers.forEach(({ card, to }) => {
        const delay = (3 - to) * CASCADE;
        card.classList.add("is-moving");
        const options = { duration: aquilaSpring.duration, delay, easing: "cubic-bezier(.45, 0, .35, 1)" };
        card.querySelector(".g-card-in").animate([{ transform: "none" }, { transform: "scale(1.035)", offset: 0.35 }, { transform: "none" }], options);
        card.querySelector(".g-card-lift").animate([{ opacity: 0 }, { opacity: 1, offset: 0.35 }, { opacity: 0 }], options)
          .finished.then(() => card.classList.remove("is-moving")).catch(() => card.classList.remove("is-moving"));
      });

      const enterDelay = 3 * CASCADE + 60;
      arriving.querySelector(".g-card-in").animate([{ opacity: 0, transform: "translateY(-12px) scale(.97)" }, { opacity: 1, transform: "none" }], { duration: aquilaSpring.duration, delay: enterDelay, easing: aquilaSpring.easing, fill: "backwards" });
      arriving.querySelector(".g-card-bar b").animate([{ transform: "scaleX(0)" }, { transform: "scaleX(.125)" }], { duration: aquilaSpring.duration, delay: enterDelay + 120, easing: aquilaSpring.easing, fill: "backwards" });

      // System Messages ticker reports one event per beat, cycling through the stages.
      const stage = beat % 4;
      beat += 1;
      const subject = stage === 0 ? arriving : movers.find((m) => m.to === stage)?.card;
      if (ticker && subject) swapText(ticker, `aquila #${subject.dataset.n} ${stages[stage].message}`, (3 - stage) * CASCADE + aquilaSpring.duration * 0.5);
    };

    // Runs on the shared clock: only while the board is on screen, its chapter is active, the tab
    // is visible, its entrance has finished and the pointer is not resting on it.
    onBeats(board, { interval: 3200, first: 1800, pauseOnHover: true, beat: tick });
  });
}
}
