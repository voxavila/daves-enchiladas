# Dave's Enchiladas

A little arcade catcher. Dave stands in a fiesta courtyard with a plate on his head while
Mexican food rains from the sky. Catch it. Dodge the peppers. Sixty seconds, three lives.

**Play it:** https://voxavila.github.io/daves-enchiladas/

On an iPhone, open that link in Safari and tap **Share → Add to Home Screen** — it installs
as a proper full-screen app with its own icon.

## How to play

- **Phone:** drag anywhere to move the plate
- **Desktop:** move the mouse, or use the arrow keys / A and D

| | |
|---|---|
| 🌯 Enchilada | +10 |
| 🌮 Taco | +25, falls faster |
| 🥛 Horchata | Plate grows to 1.7x for 8 seconds |
| 🌶️ Serrano | Costs a life. Three and you're out. |

Catching food without missing builds a combo multiplier, up to 4x.

## Development

```bash
npm install
npm run dev      # dev server
npm run build    # production build into dist/
npm run assets   # regenerate art and audio from gfx/ and music/
```

`npm run assets` needs [ffmpeg](https://ffmpeg.org) on your PATH for the audio step; without
it the music is copied through unprocessed rather than failing.

Built with [Phaser 3](https://phaser.io) and [Vite](https://vite.dev). See
[GAME_DESIGN.md](GAME_DESIGN.md) for the design and the reasoning behind the technical
choices.
