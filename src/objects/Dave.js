import Phaser from 'phaser'
import { ASSETS, DAVE_SPRITE, GAME, PLATE, POWERUP, SERRANO } from '../config.js'

/**
 * Dave, holding the plate.
 *
 * The plate is part of the photograph rather than something the game draws, so
 * the catch zone is derived from measured positions inside the artwork (see
 * DAVE_SPRITE in config.js) instead of being declared outright.
 *
 * The sprite's origin sits at the top-centre, which is the plate's surface —
 * so growing him for the horchata power-up widens the catch zone without ever
 * moving the line that food has to cross.
 */
export default class Dave extends Phaser.GameObjects.Container {
  constructor(scene) {
    super(scene, GAME.WIDTH / 2, PLATE.Y)

    this.sprite = scene.add.image(0, 0, ASSETS.DAVE).setOrigin(0.5, 0)
    this.baseScale = DAVE_SPRITE.HEIGHT / this.sprite.height
    this.sprite.setScale(this.baseScale)
    this.add(this.sprite)

    this.growth = 1
    this.targetGrowth = 1
    this.targetPlateX = this.x
    this.stunnedUntil = 0

    scene.add.existing(this)
  }

  /** Half the width of the plate in the artwork, at the current size. */
  get plateHalfWidth() {
    return (this.sprite.displayWidth * DAVE_SPRITE.PLATE_WIDTH_FRAC) / 2
  }

  /** The plate isn't quite centred in the photo, so this isn't just `this.x`. */
  get plateOffset() {
    return (DAVE_SPRITE.PLATE_CENTRE_FRAC - 0.5) * this.sprite.displayWidth
  }

  get plateCentreX() {
    return this.x + this.plateOffset
  }

  /** Y of the plate's surface — the line falling food has to cross. */
  get catchY() {
    return this.y
  }

  /** Where the finger / cursor / key input wants the plate to be. */
  moveTo(x) {
    this.targetPlateX = x
  }

  stun(now) {
    this.stunnedUntil = now + SERRANO.STUN_MS
  }

  isStunned(now) {
    return now < this.stunnedUntil
  }

  powerUp() {
    this.targetGrowth = POWERUP.DAVE_SCALE
  }

  powerDown() {
    this.targetGrowth = 1
  }

  tick(now) {
    // Ease toward the target size so the power-up pops rather than snaps.
    this.growth += (this.targetGrowth - this.growth) * POWERUP.SCALE_LERP
    this.sprite.setScale(this.baseScale * this.growth)

    if (this.isStunned(now)) {
      // Serrano hit — Dave is coughing and can't move. Shake him a little.
      this.sprite.x = Math.sin(now / 25) * 5
      return
    }
    this.sprite.x = 0

    // Clamp the plate to the screen, not the sprite. His arms are far wider
    // than the plate, and stopping when an elbow reaches the edge would leave
    // food in the corners uncatchable.
    const half = this.plateHalfWidth
    const plateTarget = Phaser.Math.Clamp(this.targetPlateX, half, GAME.WIDTH - half)
    this.x += (plateTarget - this.plateOffset - this.x) * PLATE.FOLLOW_LERP
  }
}
