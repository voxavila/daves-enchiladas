import Phaser from 'phaser'
import { GAME, MUSIC } from '../config.js'

// Generous margin around the glyph. A 38px emoji is a poor thumb target on a
// phone, and this is also the region the scenes treat as "not gameplay".
const HIT_PADDING = 26

export function loadMuted() {
  try {
    return localStorage.getItem(MUSIC.MUTE_KEY) === '1'
  } catch {
    return false
  }
}

function saveMuted(muted) {
  try {
    localStorage.setItem(MUSIC.MUTE_KEY, muted ? '1' : '0')
  } catch {
    /* storage disabled — the toggle still works for this session */
  }
}

/**
 * Speaker toggle, parked under the lives in the top-right corner.
 *
 * Returns an object with `isOver(pointer)`. Both the title screen ("tap
 * anywhere to play") and the play screen ("drag anywhere to move") listen for
 * pointer events across the whole scene, so they have to ask this before acting
 * on a tap — otherwise muting would also start the game or jerk the plate.
 *
 * `isOver` delegates to Phaser's own hit test rather than measuring bounds by
 * hand. Two independent notions of "on the button" drift apart: the first
 * version of this used its own padded-bounds math, and taps a couple of pixels
 * outside it toggled the sound *and* moved the plate.
 */
export function createMuteButton(scene) {
  scene.sound.mute = loadMuted()

  const button = scene.add
    .text(GAME.WIDTH - 34, GAME.SAFE_TOP + 74, scene.sound.mute ? '🔇' : '🔊', {
      fontSize: '38px',
    })
    .setOrigin(1, 0)
    .setDepth(50)
    .setAlpha(0.85)

  button.setInteractive(
    new Phaser.Geom.Rectangle(
      -HIT_PADDING,
      -HIT_PADDING,
      button.width + HIT_PADDING * 2,
      button.height + HIT_PADDING * 2
    ),
    Phaser.Geom.Rectangle.Contains
  )

  button.on('pointerdown', () => {
    const muted = !scene.sound.mute
    scene.sound.mute = muted
    saveMuted(muted)
    button.setText(muted ? '🔇' : '🔊')
  })

  return {
    button,
    isOver(pointer) {
      return scene.input.hitTestPointer(pointer).includes(button)
    },
  }
}
