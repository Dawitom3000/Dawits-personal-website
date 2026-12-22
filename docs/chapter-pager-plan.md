# Homepage chapters as pages: the pager (7 Dec 2026)

**15 Dec update.** The browser now handles wheel and trackpad scrolling directly. The stack follows native scroll position, and keyboard and rail navigation use browser smooth scrolling. The original gesture design below is retained for context.

Replaces the earlier "glide" and "depth pass" (both removed). Principles from the apple-design skill
(Designing Fluid Interfaces) and Chrome's parallax guidance (transform and opacity only, 2-3 layers).

## What was wrong (measured in the code, not guessed)
1. **Dead scroll.** Each chapter was followed by an 80svh "hold" spacer. A swipe had to cross 0.8 of a
   screen before the next page started to appear, so the first ~150 ms showed nothing. This is the delay.
2. **Lost content.** Bullets 2 and 3 of every chapter were revealed by scrolling *through* the hold.
   A swipe jumps over it, so they never appeared.
3. **Threshold and lock-out.** The glide ignored wheel events under 4 px, so the first part of a real
   trackpad swipe (which ramps up from 1-3 px) scrolled natively first and the glide started late.
4. **Main-thread cost.** Every scroll tick measured all 9 chapters and rewrote 3 CSS variables on each,
   which restyles their big animated graphics. That is jank on top of latency.
5. **A time animation fighting a finger.** The page ran a canned 1 s animation after the swipe instead of
   following it.

## Principles applied
- **Response / direct manipulation:** the page edge follows the fingers 1:1 from the very first wheel event.
- **Interruptibility:** a new swipe grabs the page mid-flight; it continues from where it is.
- **Velocity handoff:** on release the spring starts at the finger's velocity, so no seam.
- **Behaviour over animation:** springs (critically damped), not fixed durations.
- **Spatial consistency:** the incoming page always comes from below, the outgoing recedes up; reversed on
  swipe back.
- **One swipe, one page:** movement is clamped to one page per gesture.

## Design
**Layout.** Hold spacers shrink to 0, so one page is exactly 100svh of scroll. No dead zone.

**Pager (new `assets/js/pager.js`).** Owns one number `S` (page position, 0 = first chapter, fractional
while moving) and maps it to `scrollTop`, so keyboard, scrollbar and anchors keep working.
- wheel (trackpad or mouse): `S += deltaY / (0.85 * viewport)`, clamped to one page either side of where the
  gesture began. Reaching the next page commits at once; momentum after that is swallowed.
- gesture end (45 ms quiet): commit if travelled > 16% of a page or released at speed, else spring back.
- mouse-wheel notch (one big isolated event): move immediately, then spring to the adjacent card.
- direction changes interrupt the spring or momentum filter on the first event. In the same direction,
  a pause over 80 ms or a fresh acceleration starts another swipe.
- spring response 0.26 s (longer for multi-page jumps), starting at release velocity.
- keys: arrows, PageUp/Down, Space move one page. Anchors and the rail use the same spring.
- above the first chapter and below the last, scrolling stays native.

**Page transition (a function of `S` only, so it reverses perfectly).**
- Incoming page: its edge tracks the gesture. Its content sits 6svh low and lands as the page arrives.
- Outgoing page: recedes up 7svh and scales to 95% under a black veil that rises to 50%.
  Flat depth, no 3D tilt.

**Arrival choreography (time-based, not scroll-linked).** When a page is more than 55% in, its content
reveals in layers on a spring: copy blocks stagger 55 ms, the bullets follow one by one, the graphic rises
and settles. Once revealed, a page stays revealed (so back-swipes never re-hide text).

**Performance.** No per-frame measuring: page height is measured once. Per frame we write one scroll
position and inline styles on at most two heroes and veils. No CSS variable cascades. `will-change`
only on the pages in motion.

## Static, reduced motion, small screens
Everything is under `html.motion` and the stacked media query (1000x680 and up). Reduced motion gets plain
sticky stacking with all content visible. Phones and tablets are unchanged.

## Test plan
Realistic trackpad sequence (ramping 1,2,4,8... then decaying momentum), first-frame latency under 2 frames,
one page per swipe, light swipe reverts, flick commits, interrupt mid-flight, bullets 2-3 visible after
arrival, edges stay native, keys, anchors, rail, reduced motion, 1000-wide and short windows, frame times.
