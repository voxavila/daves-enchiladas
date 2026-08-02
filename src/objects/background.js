import { ASSETS, GAME } from '../config.js'

/**
 * The restaurant backdrop, shared by every scene so transitions don't flash.
 *
 * The art is a hair taller than 9:16, so it's scaled to cover and centred —
 * a few pixels get cropped off the top and bottom rather than the sides, which
 * keeps the counter and the tiled floor where the gameplay expects them.
 */
export function drawBackground(scene) {
  const image = scene.add.image(GAME.WIDTH / 2, GAME.HEIGHT / 2, ASSETS.BACKGROUND)
  image.setDepth(-100)

  const scale = Math.max(GAME.WIDTH / image.width, GAME.HEIGHT / image.height)
  image.setScale(scale)

  return image
}

/**
 * Darkening gradient across the top of the play area, fading to nothing by the
 * time it reaches the middle of the screen.
 *
 * The backdrop's busiest, brightest region — papel picado and strings of warm
 * bulbs — sits right where food spawns and where the HUD lives. Without this,
 * warm-toned food falling past warm-toned bulbs is genuinely hard to track.
 * It leaves the calm archway below untouched, which is where most of the
 * catching actually happens.
 */
export function drawTopGradient(scene, height = 700, maxAlpha = 0.5) {
  const key = 'top-gradient'

  if (!scene.textures.exists(key)) {
    // Built as a canvas texture rather than a Graphics gradient fill, because
    // Graphics gradients only render under WebGL and flatten to a solid block
    // on a Canvas fallback.
    const texture = scene.textures.createCanvas(key, 1, height)
    const ctx = texture.getContext()
    const gradient = ctx.createLinearGradient(0, 0, 0, height)
    gradient.addColorStop(0, `rgba(14, 8, 5, ${maxAlpha})`)
    gradient.addColorStop(1, 'rgba(14, 8, 5, 0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 1, height)
    texture.refresh()
  }

  return scene.add
    .image(0, 0, key)
    .setOrigin(0, 0)
    .setDisplaySize(GAME.WIDTH, height)
    .setDepth(-40)
}

/**
 * Dark wash over the backdrop. Used on the title and game-over screens, where
 * text has to sit on top of the art — the play screen goes without it so the
 * restaurant stays bright while you're actually playing.
 */
export function drawScrim(scene, alpha = 0.45) {
  return scene.add
    .rectangle(GAME.WIDTH / 2, GAME.HEIGHT / 2, GAME.WIDTH, GAME.HEIGHT, 0x1a1024, alpha)
    .setDepth(-50)
}
