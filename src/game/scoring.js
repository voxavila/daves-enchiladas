// Score, combo and lives state. Pure logic, no Phaser — the scene reads these
// values to draw the HUD but never reaches in and mutates them directly.

import { COMBO, GAME } from '../config.js'

export function multiplierFor(combo) {
  let multiplier = 1
  for (const [threshold, value] of COMBO.TIERS) {
    if (combo >= threshold) multiplier = value
  }
  return multiplier
}

export class Scoreboard {
  constructor() {
    this.score = 0
    this.combo = 0
    this.bestCombo = 0
    this.lives = GAME.LIVES
  }

  get multiplier() {
    return multiplierFor(this.combo)
  }

  /** A good item landed on the plate. Returns the points actually awarded. */
  catchGood(basePoints) {
    // The multiplier is applied at the level the combo had *before* this catch,
    // so a catch never pays out at a tier you only just reached.
    const awarded = basePoints * this.multiplier
    this.score += awarded
    this.combo += 1
    this.bestCombo = Math.max(this.bestCombo, this.combo)
    return awarded
  }

  /** A good item hit the floor. No life lost — only the combo breaks. */
  missGood() {
    this.combo = 0
  }

  /** A serrano landed on the plate. Returns true if that was the last life. */
  hitSerrano() {
    this.combo = 0
    this.lives = Math.max(0, this.lives - 1)
    return this.lives === 0
  }
}

export function loadBestScore() {
  try {
    return Number(localStorage.getItem(GAME.BEST_SCORE_KEY)) || 0
  } catch {
    // Private browsing / storage disabled — the game still runs, it just
    // forgets your best score.
    return 0
  }
}

export function saveBestScore(score) {
  try {
    if (score > loadBestScore()) localStorage.setItem(GAME.BEST_SCORE_KEY, String(score))
  } catch {
    /* nothing we can do, and not worth crashing the game over */
  }
}
