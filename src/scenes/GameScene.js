import Phaser from 'phaser'
import { COLORS, GAME, HUD_TEXT, ITEMS, MUSIC, POWERUP, SERRANO } from '../config.js'
import { drawBackground, drawTopGradient } from '../objects/background.js'
import { createMuteButton } from '../objects/muteButton.js'
import Dave from '../objects/Dave.js'
import { fallSpeedAt, pickItem, spawnIntervalAt } from '../game/difficulty.js'
import { Scoreboard, loadBestScore, saveBestScore } from '../game/scoring.js'

const SPAWN_MARGIN = 70
const ITEM_FONT_SIZE = 62
// A little slack so a catch that *looks* like it landed on the rim counts.
const CATCH_TOLERANCE = 12

export default class GameScene extends Phaser.Scene {
  constructor() {
    super('Game')
  }

  create() {
    drawBackground(this)
    drawTopGradient(this)

    this.scoreboard = new Scoreboard()
    this.items = []
    this.elapsed = 0
    this.spawnTimer = 0
    this.powerUpUntil = 0
    this.finished = false

    this.dave = new Dave(this)
    this.createHud()
    this.createInput()
    this.startMusic()
  }

  startMusic() {
    const track = Phaser.Utils.Array.GetRandom(MUSIC.TRACKS)
    this.music = this.sound.add(track, { loop: true, volume: MUSIC.VOLUME })
    this.music.play()

    // Scenes are torn down on restart, but the sound manager holds on to every
    // Sound it creates — stopping one leaves it registered and iterated every
    // frame, so a kid replaying fifty times would accumulate fifty of them.
    // Destroy rather than stop.
    this.events.once('shutdown', () => {
      if (!this.music) return
      this.tweens.killTweensOf(this.music)
      this.music.destroy()
      this.music = null
    })
  }

  // ---------------------------------------------------------------- HUD

  createHud() {
    this.scoreText = this.add
      .text(30, GAME.SAFE_TOP + 10, '0', { ...HUD_TEXT, fontSize: '44px' })
      .setDepth(10)

    this.livesText = this.add
      .text(GAME.WIDTH - 30, GAME.SAFE_TOP + 14, '', { fontSize: '34px' })
      .setOrigin(1, 0)
      .setDepth(10)

    this.timerText = this.add
      .text(GAME.WIDTH / 2, GAME.SAFE_TOP + 6, '', { ...HUD_TEXT, fontSize: '54px' })
      .setOrigin(0.5, 0)
      .setDepth(10)

    this.comboText = this.add
      .text(30, GAME.SAFE_TOP + 70, '', {
        ...HUD_TEXT,
        fontSize: '32px',
        strokeThickness: 6,
        color: COLORS.ACCENT,
      })
      .setDepth(10)

    // Power-up timer bar, sits just above the plate.
    this.powerBar = this.add.graphics().setDepth(10)

    this.mute = createMuteButton(this)
  }

  updateHud(now) {
    const remaining = Math.max(0, GAME.ROUND_SECONDS - this.elapsed)
    this.scoreText.setText(String(this.scoreboard.score))
    this.timerText.setText(Math.ceil(remaining).toString())
    this.timerText.setColor(remaining <= 10 ? COLORS.ACCENT : COLORS.TEXT)
    this.timerText.setScale(remaining <= 10 ? 1.1 : 1)
    this.livesText.setText('❤️'.repeat(this.scoreboard.lives))

    const mult = this.scoreboard.multiplier
    this.comboText.setText(mult > 1 ? `x${mult}  (${this.scoreboard.combo} combo)` : '')

    this.powerBar.clear()
    if (now < this.powerUpUntil) {
      const frac = (this.powerUpUntil - now) / POWERUP.DURATION_MS
      const w = 260
      const x = GAME.WIDTH / 2 - w / 2
      const y = this.dave.catchY - 46
      this.powerBar.fillStyle(0x000000, 0.2)
      this.powerBar.fillRoundedRect(x, y, w, 14, 7)
      this.powerBar.fillStyle(0xfff3c4, 0.95)
      this.powerBar.fillRoundedRect(x, y, w * frac, 14, 7)
    }
  }

  // -------------------------------------------------------------- Input

  createInput() {
    // A finger only moves the plate while it's down; a mouse tracks the cursor
    // continuously, which feels better. This is decided per event rather than
    // from a device-wide capability flag, because plenty of desktop machines
    // report touch support while the player is actually using a mouse.
    this.input.on('pointermove', (pointer) => {
      if (this.mute.isOver(pointer)) return
      if (pointer.isDown || !pointer.wasTouch) this.dave.moveTo(pointer.x)
    })
    this.input.on('pointerdown', (pointer) => {
      if (this.mute.isOver(pointer)) return
      this.dave.moveTo(pointer.x)
    })

    this.cursors = this.input.keyboard?.createCursorKeys()
    this.keyA = this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.A)
    this.keyD = this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.D)
  }

  handleKeyboard(delta) {
    if (!this.cursors) return
    const left = this.cursors.left.isDown || this.keyA?.isDown
    const right = this.cursors.right.isDown || this.keyD?.isDown
    if (!left && !right) return

    const step = (900 * delta) / 1000
    this.dave.moveTo(this.dave.plateCentreX + (right ? step : -step))
  }

  // ------------------------------------------------------------ Spawning

  get progress() {
    return this.elapsed / GAME.ROUND_SECONDS
  }

  spawnItem() {
    const def = pickItem(this.progress)
    const x = Phaser.Math.Between(SPAWN_MARGIN, GAME.WIDTH - SPAWN_MARGIN)

    const text = this.add
      .text(x, -50, def.emoji, { fontSize: `${ITEM_FONT_SIZE}px` })
      .setOrigin(0.5)

    // The backdrop is busy in places — papel picado, strings of bulbs, patterned
    // tile. Without a shadow the food vanishes into it on the way down.
    const hazard = def === ITEMS.SERRANO
    text.setShadow(0, hazard ? 6 : 5, hazard ? 'rgba(0,0,0,0.9)' : 'rgba(0,0,0,0.55)',
      hazard ? 14 : 8, false, true)

    if (hazard) {
      // A red pepper crossing red papel picado is close to invisible on shadow
      // alone. The pulse is what actually sells it — the backdrop is static, so
      // a changing silhouette reads even where the colours don't separate.
      text.setScale(1.12)
      this.tweens.add({
        targets: text,
        scale: 0.94,
        duration: 340,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.inOut',
      })
    }

    this.items.push({
      def,
      text,
      speed: fallSpeedAt(this.progress) * def.speedMul,
      prevY: text.y,
    })
  }

  // -------------------------------------------------------------- Update

  update(now, delta) {
    if (this.finished) return

    const dt = delta / 1000
    this.elapsed += dt

    this.handleKeyboard(delta)
    this.dave.tick(now)

    // Power-up expiry
    if (this.powerUpUntil && now >= this.powerUpUntil) {
      this.powerUpUntil = 0
      this.dave.powerDown()
    }

    // Spawning
    this.spawnTimer -= delta
    if (this.spawnTimer <= 0) {
      this.spawnItem()
      const base = spawnIntervalAt(this.progress)
      this.spawnTimer = base * Phaser.Math.FloatBetween(0.85, 1.15)
    }

    this.updateItems(now, dt)
    this.updateHud(now)

    if (this.elapsed >= GAME.ROUND_SECONDS) this.endRound('time')
  }

  updateItems(now, dt) {
    const catchY = this.dave.catchY
    const half = this.dave.plateHalfWidth + CATCH_TOLERANCE

    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i]
      item.prevY = item.text.y
      item.text.y += item.speed * dt
      item.text.angle += dt * 40

      // Crossing test rather than an overlap box: at 620 px/s an item can move
      // further than its own height in a frame, and a plain overlap check would
      // let it tunnel straight through the plate.
      const crossed = item.prevY < catchY && item.text.y >= catchY
      if (crossed && Math.abs(item.text.x - this.dave.plateCentreX) <= half) {
        this.resolveCatch(item, now)
        this.removeItem(i)
        continue
      }

      if (item.text.y > GAME.HEIGHT + 60) {
        if (item.def.good) this.scoreboard.missGood()
        this.removeItem(i)
      }
    }
  }

  removeItem(index) {
    const { text } = this.items[index]
    // Serranos carry an infinite pulse tween. Destroying the target doesn't
    // retire the tween, so without this every pepper spawned in a round leaves
    // one behind, still being stepped every frame.
    this.tweens.killTweensOf(text)
    text.destroy()
    this.items.splice(index, 1)
  }

  resolveCatch(item, now) {
    if (item.def === ITEMS.SERRANO) {
      const dead = this.scoreboard.hitSerrano()
      this.dave.stun(now)
      this.cameras.main.shake(SERRANO.SHAKE_MS, SERRANO.SHAKE_INTENSITY)
      this.cameras.main.flash(160, 230, 60, 60)
      if (dead) this.endRound('lives')
      return
    }

    this.scoreboard.catchGood(item.def.points)

    if (item.def === ITEMS.HORCHATA) {
      // Re-catching refreshes the clock; it does not stack the width.
      this.powerUpUntil = now + POWERUP.DURATION_MS
      this.dave.powerUp()
    }
  }

  // ---------------------------------------------------------- Round end

  endRound(reason) {
    if (this.finished) return
    this.finished = true

    const score = this.scoreboard.score
    const previousBest = loadBestScore()
    saveBestScore(score)

    // Fade rather than cut, so the round doesn't end on a hard audio edge.
    if (this.music?.isPlaying) {
      this.tweens.add({ targets: this.music, volume: 0, duration: 400 })
    }

    this.time.delayedCall(reason === 'lives' ? 700 : 250, () => {
      this.scene.start('GameOver', {
        score,
        previousBest,
        isNewBest: score > previousBest,
        bestCombo: this.scoreboard.bestCombo,
        reason,
      })
    })
  }
}
