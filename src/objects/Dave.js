import Phaser from 'phaser'
import { ASSETS, COLORS, DAVE_SPRITE, GAME, PLATE, POWERUP, SERRANO } from '../config.js'

/**
 * Dave and his plate.
 *
 * The plate is drawn on top of the sprite so it reads as balanced on his cap.
 * The source art has no arms, and drawing vector ones against a rendered
 * caricature looked wrong, so he carries it on his head instead.
 */
export default class Dave extends Phaser.GameObjects.Container {
  constructor(scene) {
    super(scene, GAME.WIDTH / 2, PLATE.Y)

    this.sprite = scene.add.image(0, DAVE_SPRITE.TOP_OFFSET, ASSETS.DAVE).setOrigin(0.5, 0)
    this.sprite.setScale(DAVE_SPRITE.HEIGHT / this.sprite.height)

    this.plate = scene.add.graphics()
    this.add([this.sprite, this.plate])

    this.plateScale = 1
    this.targetPlateScale = 1
    this.targetX = this.x
    this.stunnedUntil = 0

    this.drawPlate()
    scene.add.existing(this)
  }

  drawPlate() {
    const p = this.plate
    const w = PLATE.WIDTH
    const h = PLATE.HEIGHT
    p.clear()
    // Dark outline to match the sticker-style edge on Dave's cutout.
    p.fillStyle(COLORS.PLATE_OUTLINE, 1)
    p.fillEllipse(0, 0, w + 8, h + 8)
    p.fillStyle(COLORS.PLATE_RIM, 1)
    p.fillEllipse(0, 2, w, h)
    p.fillStyle(COLORS.PLATE, 1)
    p.fillEllipse(0, -2, w, h)
  }

  /** Where the finger / cursor / key input wants the plate to be. */
  moveTo(x) {
    this.targetX = x
  }

  stun(now) {
    this.stunnedUntil = now + SERRANO.STUN_MS
  }

  isStunned(now) {
    return now < this.stunnedUntil
  }

  powerUp() {
    this.targetPlateScale = POWERUP.PLATE_SCALE
  }

  powerDown() {
    this.targetPlateScale = 1
  }

  get halfWidth() {
    return (PLATE.WIDTH * this.plateScale) / 2
  }

  /** Y of the plate's top surface — the line falling food has to cross. */
  get catchY() {
    return this.y - PLATE.HEIGHT / 2
  }

  tick(now) {
    // Ease the plate width toward its target so the power-up pops rather than snaps.
    this.plateScale += (this.targetPlateScale - this.plateScale) * POWERUP.SCALE_LERP
    this.plate.scaleX = this.plateScale

    if (this.isStunned(now)) {
      // Serrano hit — Dave is coughing and can't move. Shake him a little.
      this.sprite.x = Math.sin(now / 25) * 5
      return
    }
    this.sprite.x = 0

    const half = this.halfWidth
    const clamped = Phaser.Math.Clamp(this.targetX, half, GAME.WIDTH - half)
    this.x += (clamped - this.x) * PLATE.FOLLOW_LERP
  }
}
