// Pure difficulty + spawn-table logic. No Phaser in here on purpose — this is
// the part most likely to get tuned, and it stays testable in isolation.

import { DIFFICULTY, GOOD_ITEM_WEIGHTS, ITEMS } from '../config.js'

function lerp(a, b, t) {
  return a + (b - a) * t
}

/**
 * Converts round progress (0 = start, 1 = time up) into a ramp position,
 * holding at the easy end through the warmup before climbing to 1.
 */
export function rampAt(progress) {
  const p = Math.min(Math.max(progress, 0), 1)
  if (p <= DIFFICULTY.WARMUP) return 0
  return (p - DIFFICULTY.WARMUP) / (1 - DIFFICULTY.WARMUP)
}

export function spawnIntervalAt(progress) {
  const [from, to] = DIFFICULTY.SPAWN_INTERVAL_MS
  return lerp(from, to, rampAt(progress))
}

export function fallSpeedAt(progress) {
  const [from, to] = DIFFICULTY.FALL_SPEED
  return lerp(from, to, rampAt(progress))
}

export function serranoChanceAt(progress) {
  const [from, to] = DIFFICULTY.SERRANO_CHANCE
  return lerp(from, to, rampAt(progress))
}

/**
 * Picks which item to spawn next.
 * @param {number} progress round progress, 0..1
 * @param {() => number} rand random source in [0, 1)
 */
export function pickItem(progress, rand = Math.random) {
  if (rand() < serranoChanceAt(progress)) return ITEMS.SERRANO

  const total = Object.values(GOOD_ITEM_WEIGHTS).reduce((sum, w) => sum + w, 0)
  let roll = rand() * total
  for (const [key, weight] of Object.entries(GOOD_ITEM_WEIGHTS)) {
    roll -= weight
    if (roll < 0) return ITEMS[key]
  }
  return ITEMS.ENCHILADA
}
