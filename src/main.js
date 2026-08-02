import Phaser from 'phaser'
import { GAME } from './config.js'
import BootScene from './scenes/BootScene.js'
import TitleScene from './scenes/TitleScene.js'
import GameScene from './scenes/GameScene.js'
import GameOverScene from './scenes/GameOverScene.js'

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#2b1a10',
  scale: {
    // Fixed virtual resolution, letterboxed to fit whatever screen we're on.
    // This is what makes one build work on desktop and on every iPhone shape.
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: GAME.WIDTH,
    height: GAME.HEIGHT,
  },
  // No physics system: catch detection is a line-crossing test in GameScene,
  // which is both simpler and safer than an overlap box against a plate that
  // changes width.
  scene: [BootScene, TitleScene, GameScene, GameOverScene],
})

// Dev-only handle so the running game can be inspected from the console.
if (import.meta.env.DEV) window.__game = game
