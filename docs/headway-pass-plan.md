# Headway boarding pass: motion plan (4 Dec 2026)

Builds on docs/experience-motion-plan.md (same shared rules: real content, transform and
opacity only, critically damped springs, runs only when seen, complete at rest).

## What was wrong
The pass told the story correctly, but each beat was small: a plane hopping along a line,
a text cross-fade and a faint scan. Nothing on it felt like an object you hold, and the
finale (the stamp) was over in half a second.

## Research (what makes ticket and card motion feel premium)
- **Tilt and glare.** Holographic and wallet-style cards tilt in 3D toward the pointer
  while a light highlight slides over the surface. It reads as a physical object.
  Smooth tilting needs JavaScript; it should follow the pointer on a spring.
- **Split-flap (Solari) boards.** The signature of departure halls. Realism comes from a
  two-half flap with a visible seam, a 3D rotation with perspective, and stepping through
  the character set one flap at a time until the target character is reached, so cells
  finish at different moments.
- **Tear-off stub.** Ticket components that tear the stub along the perforation, often
  with a stamp, make the moment of use tangible.
- **Apple fluid-interface guidance** (apple-design skill): animate from the current value,
  critically damped springs by default, hint the direction of travel, and keep enter and
  exit paths consistent.

## Design
1. **Pointer tilt and glare** (mouse only): the pass tilts up to about 6 degrees toward the
   cursor on a spring, a soft highlight follows, and a thin holographic band on the stub
   shifts colour. It springs back flat when the pointer leaves.
2. **Split-flap status board** on the stub: CONSULT, ADMITTED, VISA OK, DEPARTED. The
   "Stage N of 4" digit is a flap too. Cells step through the alphabet and land with a small
   bounce, staggered left to right.
3. **The flight** (flight-tracker style, like Flighty): each hop is an arc. The plane
   taxis and accelerates, cruises and slows to land (ease-in-out), with its nose following
   the curve once airborne. It grows slightly at altitude while its blurred shadow stays on
   the ground below. A coral trail draws behind it and cools into a dotted "flown" arc.
   Touchdown settles the plane and sends a ring out from the stop. The plane in
   ADD → ABROAD is the overall progress marker, moving a quarter of the way per stage.
4. **Stage highlight glides**: a single navy pill slides between the stage labels (one
   element moved with FLIP), instead of each label switching on and off.
5. **Barcode scan** on every arrival.
6. **Departure finale**: the plane takes off out of the pass, climbing toward the viewer
   and fading, then the stamp thumps onto the stub and the stub tears away along the
   perforation. The pass holds for a moment.
7. **Next client**: the used pass drops away, a fresh one rises in, tilted back, and settles.
   The board flips back to CONSULT.

## Content
Nothing new is claimed. The status words are illustrative board codes for the four
archive stages; the rest of the pass (service, team, founded, role) is unchanged.

## Static and reduced motion
A complete pass at Departure: DEPARTED on the board, stamp on the stub, stub attached.
