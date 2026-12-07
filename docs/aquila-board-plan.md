# Aquila board: motion and content plan (3 Dec 2026)

## What was wrong
- Cards were empty grey bars, so the graphic said nothing about Aquila.
- Each lane ran its own endless conveyor that animated `top` (a layout property), so motion was linear, could stutter, and had no relationship between lanes.
- A header overlay hid cards as they scrolled up, leaving half-cut cards at the lane edges.

## Concept: one project's journey through Aquila
The board behaves like a real Kanban in Aquila. Each card is a client dataset project. On every tick the pipeline advances: the oldest card in Delivery is handed off and leaves, each lane's oldest card moves to the next stage, and a new client project arrives in Intake. The cascade runs right to left (Delivery first), like work being pulled through.

## Content (from the CV, case study, and the Aquila screenshot)
- Header: `Aquila · internal workflow` and `Deployed internally`.
- Lanes keep their names: Intake, Collection, Review, Delivery.
- Card: project tag (`Project 01`... clearly illustrative), a status chip, one step line, and a 4-step progress bar.
- Step lines use Aquila's own modules and wording:
  - Intake: "Client requirements analysed" / "Scope and delivery agreed"
  - Collection: "Assigned in Mindflow Tasks" / "Dataset collection underway"
  - Review: "Quality check in Review Queue" / "Reviewer feedback returned"
  - Delivery: "Handed to client" / "Logged in Team Stats"
- Footer ticker in the voice of System Messages: "System message · Project 07 moved to Review".
- No metrics, client names or task types are invented. The existing note ("Illustration... Not live data") stays.

## Motion rules (Apple fluid-interface guidance)
- Only `transform` and `opacity` animate (compositor-only).
- Moves use FLIP: measure, move the card in the DOM, then animate from the old position with a critically damped spring (damping 1.0, response ~0.5 s). No bounce, because the user didn't throw anything.
- The moving card lifts slightly (scale 1.03, shadow fades in) and settles on arrival, which telegraphs the direction it's going.
- The progress bar grows with the same spring. The chip text crossfades.
- Springs run as WAAPI animations with a generated `linear()` easing, falling back to a smooth cubic-bezier.
- Every animation starts from the current state, so pausing and resuming never jumps.
- Pauses when the chapter is off screen (`.is-paused`), the tab is hidden, or the pointer is over the board.
- Reduced motion or no JavaScript: a complete, static board with two cards per lane.

## Layout
- Fixed card height and two cards per lane, so lanes never change size while cards move.
- Homepage chapter on desktop: 2x2 lanes. Case page: 4 columns. Phones: 2x2 with two-line step text.
