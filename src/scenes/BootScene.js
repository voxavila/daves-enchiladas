import Phaser from 'phaser'
import { ASSETS, COLORS, GAME, MUSIC } from '../config.js'

/** Loads the artwork once, up front, then hands off to the title screen. */
export default class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot')
  }

  preload() {
    const barWidth = 420
    const x = (GAME.WIDTH - barWidth) / 2
    const y = GAME.HEIGHT / 2

    this.add
      .text(GAME.WIDTH / 2, y - 60, 'Warming the comal…', {
        fontFamily: 'Georgia, serif',
        fontSize: '34px',
        color: COLORS.TEXT,
      })
      .setOrigin(0.5)

    const track = this.add.graphics()
    track.fillStyle(0xffffff, 0.15)
    track.fillRoundedRect(x, y, barWidth, 16, 8)

    const fill = this.add.graphics()
    this.load.on('progress', (value) => {
      fill.clear()
      fill.fillStyle(0xe63946, 1)
      fill.fillRoundedRect(x, y, barWidth * value, 16, 8)
    })

    this.load.setPath('gfx')
    this.load.image(ASSETS.BACKGROUND, 'background.jpg')
    this.load.image(ASSETS.DAVE, 'dave.png')
    this.load.image(ASSETS.LOGO, 'logo.png')

    this.load.setPath('audio')
    for (const track of MUSIC.TRACKS) this.load.audio(track, `${track}.mp3`)
  }

  create() {
    this.scene.start('Title')
  }
}
