// Every tuning number in the game lives here. If you want to make the game
// easier, harder, faster or slower, this is the only file you need to open.

export const GAME = {
  // Fixed virtual resolution. All game logic works in these coordinates and
  // never reads the real canvas size, so every screen shape scales cleanly.
  //
  // 720x1560 is 19.5:9 — the aspect of every modern iPhone (390x844, 430x932,
  // 414x896 all land within a thousandth of it). Matching it means the game
  // fills the screen edge to edge on the target device with no letterbox bars.
  // Wider screens (desktop, iPad, the old 16:9 SE) letterbox gracefully instead.
  WIDTH: 720,
  HEIGHT: 1560,

  // Keep HUD and gameplay out of these bands — notch / Dynamic Island up top,
  // home indicator along the bottom.
  SAFE_TOP: 60,
  SAFE_BOTTOM: 50,

  ROUND_SECONDS: 60,
  LIVES: 3,

  BEST_SCORE_KEY: 'davesenchiladas.best',
}

export const ASSETS = {
  BACKGROUND: 'background',
  DAVE: 'dave',
  LOGO: 'logo',
}

export const MUSIC = {
  // One of these is picked at random for each round.
  TRACKS: ['arcade-sombrero-chase-1', 'arcade-sombrero-chase-2'],
  VOLUME: 0.4,
  MUTE_KEY: 'davesenchiladas.muted',
}

export const DAVE_SPRITE = {
  // On-screen height of the cutout. Chosen so the plate *inside* the artwork
  // comes out ~190 units wide, which is the width the difficulty curve was
  // tuned against.
  HEIGHT: 303,

  // Where the plate sits inside the artwork, as fractions of the trimmed
  // sprite. Dave now holds a real plate in the photograph rather than a drawn
  // one, so the catch zone is measured from the art instead of declared.
  //
  // Measured on the cutout: the plate is a flat band across the top spanning
  // x 680..1697 of 2340. Re-measure these if the sprite is replaced — the
  // helper in GAME_DESIGN.md explains how.
  PLATE_WIDTH_FRAC: 0.435,
  PLATE_CENTRE_FRAC: 0.508,
}

export const PLATE = {
  // The catch line — the plate's top surface, which is the top of the sprite.
  // Set so Dave's torso runs just off the bottom edge of the screen.
  Y: GAME.HEIGHT - 270,
  // Horizontal travel speed when using the keyboard (px/sec).
  KEY_SPEED: 900,
  // How quickly the plate eases toward the finger/cursor. 1 = instant.
  FOLLOW_LERP: 0.35,
}

export const ITEMS = {
  ENCHILADA: { key: 'ENCHILADA', emoji: '🌯', points: 10, speedMul: 1.0, good: true },
  TACO: { key: 'TACO', emoji: '🌮', points: 25, speedMul: 1.4, good: true },
  HORCHATA: { key: 'HORCHATA', emoji: '🥛', points: 5, speedMul: 0.9, good: true },
  SERRANO: { key: 'SERRANO', emoji: '🌶️', points: 0, speedMul: 1.1, good: false },
}

// Relative weights among the *good* items (serrano is rolled separately, since
// its share of spawns ramps with difficulty).
export const GOOD_ITEM_WEIGHTS = {
  ENCHILADA: 68,
  TACO: 22,
  HORCHATA: 10,
}

export const DIFFICULTY = {
  // Each pair is [value at round start, value at round end]. The game lerps
  // between them based on how much of the round has elapsed.
  SPAWN_INTERVAL_MS: [900, 320],
  // Keyed to the fall distance (spawn at -50 down to the catch line), so the
  // pace stays constant when the canvas or the plate height moves: food takes
  // ~4.0s to reach the plate at the start of a round and ~1.7s at the end.
  // Currently 1340 units. Rescale these if PLATE.Y or GAME.HEIGHT change.
  FALL_SPEED: [340, 810],
  SERRANO_CHANCE: [0.08, 0.22],
  // Fraction of the round spent at the starting values before the ramp begins,
  // so the first few seconds are calm enough to learn the controls.
  WARMUP: 0.15,
}

export const COMBO = {
  // [catches required, multiplier] — highest matching threshold wins.
  TIERS: [
    [0, 1],
    [5, 2],
    [10, 3],
    [20, 4],
  ],
}

export const POWERUP = {
  DURATION_MS: 8000,
  // The plate is part of the photograph now, so the whole of Dave grows with
  // it — which is what the very first sketch of this game wanted ("horchata
  // makes him big, like Mario"). 1.4 rather than the old 1.7: scaling the
  // entire sprite is far more dramatic on screen than widening a drawn ellipse
  // was, and 1.7 pushed him wider than the screen.
  DAVE_SCALE: 1.4,
  // How fast he grows/shrinks when the power-up starts or ends.
  SCALE_LERP: 0.15,
}

export const SERRANO = {
  STUN_MS: 400,
  SHAKE_MS: 260,
  SHAKE_INTENSITY: 0.012,
}

export const COLORS = {
  PLATE: 0xfff8f0,
  PLATE_RIM: 0xd9c9b6,
  PLATE_OUTLINE: 0x1a1210,
  TEXT: '#fff8f0',
  TEXT_DARK: '#3d1f0a',
  OUTLINE: '#2b1a10',
  ACCENT: '#e63946',
  TEAL: '#7eb0bc',
}

// Cream fill over a heavy dark stroke, so HUD text stays legible against both
// the pale sky and the busy tiled floor of the background art.
export const HUD_TEXT = {
  fontFamily: 'Georgia, serif',
  color: COLORS.TEXT,
  stroke: COLORS.OUTLINE,
  strokeThickness: 8,
  fontStyle: 'bold',
}
