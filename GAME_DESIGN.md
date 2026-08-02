# Dave's Enchiladas — Game Design & Build Plan

## Concept

Dave stands at the bottom of the screen holding a plate. Mexican food rains from the sky.
Move side to side, catch as much as you can before the clock runs out — and do *not* catch
the serrano peppers.

**60-second round. 3 lives. Beat your high score.**

### Design history (for context)

The idea started as a side-scrolling runner — Dave jumps over enchiladas, horchata makes him
grow like Mario. It became a catcher instead: one screen, one input axis, no level design,
no platform collision, no camera. The runner ideas carried over rather than died — horchata's
"get big" is now **a bigger plate**.

---

## Core mechanics

### Input
- **Touch (primary):** drag anywhere on screen to move the plate; the plate follows your finger's X.
- **Keyboard (secondary):** arrow keys / A-D.
- **Mouse:** plate follows cursor X.

Touch is primary because this becomes an iPhone app. **No mechanic may require a keyboard.**

### Falling objects

| Object | Emoji | Points | Behavior |
|---|---|---|---|
| Enchilada | 🌯 | +10 | The staple. Most common spawn. |
| Taco | 🌮 | +25 | Rarer, falls ~40% faster. |
| Serrano pepper | 🌶️ | — | **Costs a life.** Explosion particles, screen shake, Dave stunned ~0.4s. |
| Horchata | 🥛 | +5 | **Power-up:** plate grows to 1.7x for 8 seconds. |

Missing a good item costs no life — it only breaks your combo.

### Combo multiplier
Consecutive catches without a miss build a multiplier:
- 5 catches → **x2**
- 10 catches → **x3**
- 20 catches → **x4** (cap)

Resets on a miss or a serrano hit. This is what stops the game from being "camp under the
safest lane" — it rewards actually chasing food across the screen.

### Horchata power-up
Plate scales to 1.7x width for 8 seconds, with a visible timer ring or bar.
Built-in risk: a wider plate also catches serranos more easily. Power and danger in one item.

Stacking: catching a second horchata refreshes the timer, it does not grow the plate further.

### Difficulty ramp (over the 60s)
| | Start | End |
|---|---|---|
| Spawn interval | 900ms | 320ms |
| Fall speed | 330 px/s | 790 px/s |
| Serrano share of spawns | 8% | 22% |

First ~10 seconds are gentle enough to learn the controls. Last ~15 are deliberately chaotic.

### Game over
Triggered by the timer hitting zero **or** the third serrano hit.
Shows final score, best score, and a big Play Again button. High score persists locally.

---

## Technical plan

**Stack:** Phaser 3 + Vite (JS). Later wrapped with **Capacitor** for native iOS.

### The iOS constraint set — these hold from day one

The iOS path is Capacitor wrapping this same codebase, not a Swift rewrite. That only works
cheaply if these are true from the first commit:

1. **Portrait, fixed virtual resolution: 720 x 1560.** Phaser `Scale.FIT` + `CENTER_BOTH`.
   All game logic uses these virtual coordinates and never reads real pixel dimensions —
   so every iPhone aspect ratio and every desktop window "just works."

   720x1560 is **19.5:9**, the aspect of every modern iPhone — 390x844, 430x932 and 414x896
   all land within a thousandth of it. Matching it exactly means the game fills the phone
   screen edge to edge with no letterbox bars. Wider screens (desktop, iPad, the old 16:9
   iPhone SE) letterbox gracefully rather than cropping gameplay.

   This replaced an earlier 720x1280 canvas. If it changes again, `DIFFICULTY.FALL_SPEED`
   has to move with it — see the note in `config.js`. Fall distance is what sets the pace,
   and it's a function of canvas height.
2. **Safe-area margins.** Keep the HUD out of the top 60px and bottom 50px of the virtual
   canvas. That's the notch / Dynamic Island and the home indicator. Cheap now, ugly to fix later.
3. **Audio unlocks on first user gesture.** iOS WKWebView blocks audio until the user taps.
   The title screen's Play button is the unlock point — no sound before it.
4. **Touch-first, keyboard-optional.** Already covered above, restated because it's the
   easiest rule to accidentally break.
5. **No web APIs that WKWebView lacks.** Plain Canvas/WebGL, `localStorage`, no fullscreen
   API dependencies, no gamepad, no service workers.
6. **Game constants live in one `config.js`.** All tuning numbers in one place — makes
   balancing a five-second edit instead of a scavenger hunt.
7. **Game logic separated from Phaser scene code** where it's natural to do so. Not dogmatic
   about it, but spawn tables, scoring, and difficulty curves should be plain functions.

### Art

Source art lives in `gfx/` (raw MidJourney exports). `npm run assets` processes it into
game-ready files in `public/gfx/`, which is what the game actually loads:

| Source | Output | Processing |
|---|---|---|
| `daves-enchilada-world-2.png` | `background.jpg` | Scaled to cover 1440x3120 (2x the play area) |
| `grandpa-daves-plate.png` | `dave.png` | Vision segmentation, trimmed, 700px tall |
| `daves-enchilada-logo.png` | `logo.png` | Background keyed out, trimmed, 560px tall |

Sources are named by the `BACKGROUND_SRC` / `DAVE_SRC` / `LOGO_SRC` constants at the top of
the script.

MidJourney can't output transparency, so the cutouts are made by flood-filling the backdrop
inward from the image border — not a global colour match, which would punch holes in the
whites of Dave's eyes and the cream in the logo's distressing. Two things that specifically
had to be handled:

- **The seed colour is the most common border colour, not the corner average.** Dave's collar
  runs into the bottom two corners of his source image; averaging that dark red in with the
  green backdrop produced a seed that matched his skin, and the fill ate his face.
- **Only the largest connected opaque region survives.** The fill stops wherever the backdrop
  stops looking like itself, stranding fragments — a dark stain in the corner of the logo's
  parchment, for one. The real artwork is always a single connected blob.
- **A painted-on transparency checkerboard is detected and keyed as two colours.** A PNG
  exported as "transparent" sometimes arrives with the editor's grey-and-white checkerboard
  baked into the pixels and no alpha channel at all. The two shades are ~79 apart, far beyond
  the local step threshold, so a plain fill strands every other square around the subject. The
  test is deliberately narrow — two distinct, light, near-neutral greys covering most of the
  border — so it can't misfire on art sitting on a coloured backdrop. The match tolerance is
  tight (16) because the pattern is synthetic and perfectly flat; anything looser walks into
  Dave's white hair.

Sources that arrive with a genuine alpha channel skip keying altogether and keep their own
edges — re-deriving a mask from RGB would replace clean anti-aliasing with a guess.

**Photographs go through `tools/matte.swift` instead of the colour fill.** Colour keying cannot
touch Dave's plate photo at all: the white plate is within 7 of the white studio backdrop, so a
fill walks straight through it, and the gap framed by his arms is enclosed, so a fill seeded
from the border can never reach it. The Swift helper uses Vision's foreground-instance
segmentation, which identifies the *subject* rather than matching colours, and solves both.

It's macOS-only and takes about a minute, so results are cached in `gfx/.matted/` keyed on the
source's modification time. If Vision isn't available the pipeline falls back to colour keying
rather than failing. Sources that need it are marked with `{ segment: true }`.

Which source file is the backdrop is set by `BACKGROUND_SRC` at the top of the script.

Falling food is still emoji (🌯🌮🌶️🥛) rendered as Phaser text, with a drop shadow —
the backdrop is busy in places, and without one the food disappears into the papel picado and
the patterned tile on the way down.

The night-fiesta backdrop put the busiest, brightest region (banners and strings of bulbs) at
the *top*, exactly where food spawns and the HUD sits. Two things compensate:

- A darkening gradient across the top ~45% of the play area, fading to nothing by the
  archway, which is where most catching actually happens.
- **Serranos pulse.** A red pepper crossing red papel picado is nearly invisible on colour
  and shadow alone — the pulse is what sells it, because the backdrop is static and a
  changing silhouette reads even where the colours don't separate. Worth preserving if the
  art changes again: the hazard is the one thing the player must never miss.

### Dave and the plate

Dave holds a real plate in the photograph, so the game no longer draws one. The catch zone is
**measured from the artwork** rather than declared: `DAVE_SPRITE.PLATE_WIDTH_FRAC` (0.435) and
`PLATE_CENTRE_FRAC` (0.508) locate the plate inside the trimmed sprite, and `DAVE_SPRITE.HEIGHT`
is chosen so the plate lands at ~190 units wide — the width the difficulty curve was tuned to.

The sprite's origin is its top-centre, which is the plate's surface. That means growing him for
the power-up widens the catch zone **without moving the line food has to cross**.

Two things that will bite if the art is replaced:

- **Re-measure the plate fractions.** Scan the top rows of the cutout for the opaque span; the
  plate is the flat band across the top. Everything else follows from those two numbers.
- **Clamping is on the plate, not the sprite.** His arms are far wider than the plate, and
  stopping when an elbow hits the screen edge would leave food in the corners uncatchable.

### Why the power-up grows all of Dave

The plate can't be widened on its own. Stretching the middle of the sprite would stretch his
head with it, and slicing the plate band out to stretch separately would need his arms to
follow — they attach at the shoulders and run diagonally, so translating them outward tears
them away from his body at the seam. Doing it properly means rigging the arms as separate
layers and rotating them about the shoulder, which needs layered source art.

So the whole sprite scales instead, which is what the very first sketch of this game asked for
anyway ("horchata makes him big, like Mario"). 1.4x rather than the old 1.7x: scaling a whole
photograph is far more dramatic on screen than widening a drawn ellipse was, and 1.7 pushed him
wider than the screen.

Re-run `npm run assets` any time the art in `gfx/` changes.

### Music

MP3s in `music/` are processed into `public/audio/` by the same command. One track is picked
at random per round, loops, plays at 40% volume, and fades out over 400ms when the round ends.
A speaker toggle sits under the lives; the setting persists in localStorage.

Processing strips the embedded cover art, re-encodes to ~130kbps VBR (roughly two thirds the
original size), and trims any trailing fade-out — a fade would make a looping track dip in
volume and then snap back to full at the loop point. Short fades are applied at the cut so it
doesn't click. This step needs `ffmpeg` on PATH; without it the files are copied through
unprocessed rather than failing the build.

Note the loop is level-matched but not *musically* seamless — the cut isn't bar-aligned. It
doesn't currently matter: rounds are 60s and the tracks are ~94s, so the loop point is never
reached in normal play.

---

## Build phases

**Phase 1 — Playable core**
Vite + Phaser scaffold. Portrait canvas. Dave moves via touch/mouse/keyboard.
Food spawns and falls. Catch detection works. Score counts up.
*Exit condition: it's a game you can actually play.*

**Phase 2 — Stakes**
Serrano peppers, 3 lives, 60-second timer, game-over screen, restart.
*Exit condition: it's a game you can lose.*

**Phase 3 — Depth**
Horchata power-up, combo multiplier, difficulty ramp.
*Exit condition: the full design above is implemented.*

**Phase 4 — Juice**
Remaining: catch particles, sound effects, score pop-ups.
Already in: looping music with a mute toggle, screen shake and a red flash on serrano hits,
title and game-over screens, high score in localStorage.
*Exit condition: it feels good, not just correct.*

Known easy wins when download size starts to matter (currently ~7.5MB, over half of it audio):
- `dave.png` and `logo.png` are ~530KB each. WebP with alpha would cut roughly 80% —
  WKWebView has supported it since iOS 14.
- The two music tracks are ~1.5MB each. Dropping to ~96kbps, or shortening them to 60s to
  match the round length, would roughly halve that.
- Nothing is cached offline. A service worker would make the home-screen app work without a
  signal and skip the download entirely on repeat plays.

**Phase 5 — iOS**
Add Capacitor, build the Xcode project, run in the iOS Simulator, tune for real device
aspect ratios and safe areas.
*Requires: full Xcode installed (currently only Command Line Tools are present).*

Phases 1–3 are the game. Phases 4–5 are what make it worth playing and shipping.

---

## Deferred / parked ideas

- **Gravy enchilada** — a low-value or mildly negative item. Cut for now; the serrano
  already carries the "avoid this" role, and a second bad item muddies the read.
- **Runner mode** — the original jump-over-obstacles concept, as a second mode later.
- **Endless mode** — no timer, difficulty ramps forever, lives are the only limit.
