import Phaser from 'phaser'
import { ASSETS, COLORS, GAME, HUD_TEXT } from '../config.js'
import { drawBackground, drawScrim } from '../objects/background.js'
import { loadBestScore } from '../game/scoring.js'

export default class GameOverScene extends Phaser.Scene {
  constructor() {
    super('GameOver')
  }

  create(data) {
    const { score = 0, isNewBest = false, bestCombo = 0, reason = 'time' } = data

    drawBackground(this)
    drawScrim(this, 0.55)

    const logo = this.add.image(GAME.WIDTH / 2, 250, ASSETS.LOGO)
    logo.setScale(190 / logo.height)
    logo.setAlpha(0.9)

    const headline = reason === 'lives' ? 'TOO SPICY!' : "TIME'S UP!"
    this.add
      .text(GAME.WIDTH / 2, 470, headline, { ...HUD_TEXT, fontSize: '82px' })
      .setOrigin(0.5)

    this.add
      .text(GAME.WIDTH / 2, 580, reason === 'lives' ? '🌶️🌶️🌶️' : '🌯🌮🥛', { fontSize: '54px' })
      .setOrigin(0.5)

    this.add
      .text(GAME.WIDTH / 2, 760, String(score), {
        ...HUD_TEXT,
        fontSize: '140px',
        color: COLORS.ACCENT,
      })
      .setOrigin(0.5)

    this.add
      .text(GAME.WIDTH / 2, 870, 'POINTS', { ...HUD_TEXT, fontSize: '30px', strokeThickness: 5 })
      .setOrigin(0.5)

    if (isNewBest && score > 0) {
      const badge = this.add
        .text(GAME.WIDTH / 2, 960, '★ NEW BEST ★', {
          ...HUD_TEXT,
          fontSize: '44px',
          strokeThickness: 0,
          backgroundColor: '#2a9d8f',
          padding: { x: 26, y: 12 },
        })
        .setOrigin(0.5)
      this.tweens.add({
        targets: badge,
        scale: 1.08,
        duration: 600,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.inOut',
      })
    } else {
      this.add
        .text(GAME.WIDTH / 2, 960, `Best: ${loadBestScore()}`, {
          ...HUD_TEXT,
          fontSize: '38px',
          strokeThickness: 5,
          color: COLORS.TEAL,
        })
        .setOrigin(0.5)
    }

    this.add
      .text(GAME.WIDTH / 2, 1040, `Best combo: ${bestCombo}`, {
        ...HUD_TEXT,
        fontSize: '30px',
        strokeThickness: 5,
      })
      .setOrigin(0.5)

    const again = this.add
      .text(GAME.WIDTH / 2, 1210, 'PLAY AGAIN', {
        ...HUD_TEXT,
        fontSize: '52px',
        strokeThickness: 0,
        backgroundColor: COLORS.ACCENT,
        padding: { x: 44, y: 20 },
      })
      .setOrigin(0.5)

    this.tweens.add({
      targets: again,
      scale: 1.05,
      duration: 700,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.inOut',
    })

    this.add
      .text(GAME.WIDTH / 2, 1370, 'Title screen', {
        ...HUD_TEXT,
        fontSize: '28px',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', (_p, _x, _y, event) => {
        event?.stopPropagation()
        this.scene.start('Title')
      })

    // Short delay so the tap that ended the round can't immediately restart it.
    this.time.delayedCall(400, () => {
      this.input.once('pointerdown', () => this.scene.start('Game'))
      this.input.keyboard?.once('keydown-SPACE', () => this.scene.start('Game'))
    })
  }
}
