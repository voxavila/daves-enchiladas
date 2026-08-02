import Phaser from 'phaser'
import { ASSETS, COLORS, GAME, HUD_TEXT } from '../config.js'
import { drawBackground, drawScrim } from '../objects/background.js'
import { createMuteButton } from '../objects/muteButton.js'
import { loadBestScore } from '../game/scoring.js'

/**
 * Title screen. Also the audio-unlock point for the eventual iOS build —
 * iOS WebViews refuse to play sound until the user has tapped something, and
 * that tap is the "Play" tap here.
 */
export default class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title')
  }

  create() {
    drawBackground(this)
    drawScrim(this)

    const logo = this.add.image(GAME.WIDTH / 2, 360, ASSETS.LOGO)
    logo.setScale(360 / logo.height)
    this.tweens.add({
      targets: logo,
      angle: 3,
      duration: 2600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.inOut',
    })

    this.add
      .text(GAME.WIDTH / 2, 660, "DAVE'S", { ...HUD_TEXT, fontSize: '70px' })
      .setOrigin(0.5)

    this.add
      .text(GAME.WIDTH / 2, 752, 'ENCHILADAS', {
        ...HUD_TEXT,
        fontSize: '84px',
        color: COLORS.ACCENT,
      })
      .setOrigin(0.5)

    this.add
      .text(
        GAME.WIDTH / 2,
        890,
        'Catch the food. Dodge the peppers.\nHorchata makes your plate huge.',
        { ...HUD_TEXT, fontSize: '30px', strokeThickness: 5, align: 'center', lineSpacing: 12 }
      )
      .setOrigin(0.5)

    const best = loadBestScore()
    if (best > 0) {
      this.add
        .text(GAME.WIDTH / 2, 1000, `Best: ${best}`, {
          ...HUD_TEXT,
          fontSize: '36px',
          strokeThickness: 5,
          color: COLORS.TEAL,
        })
        .setOrigin(0.5)
    }

    const prompt = this.add
      .text(GAME.WIDTH / 2, 1190, 'TAP TO PLAY', {
        ...HUD_TEXT,
        fontSize: '52px',
        strokeThickness: 0,
        backgroundColor: COLORS.ACCENT,
        padding: { x: 44, y: 20 },
      })
      .setOrigin(0.5)

    this.tweens.add({
      targets: prompt,
      scale: 1.06,
      duration: 700,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.inOut',
    })

    this.add
      .text(GAME.WIDTH / 2, 1360, 'Drag to move  ·  or use ← →', {
        ...HUD_TEXT,
        fontSize: '26px',
        strokeThickness: 5,
      })
      .setOrigin(0.5)

    const mute = createMuteButton(this)

    const start = () => this.scene.start('Game')
    this.input.on('pointerdown', (pointer) => {
      if (mute.isOver(pointer)) return
      start()
    })
    this.input.keyboard?.once('keydown-SPACE', start)
  }
}
