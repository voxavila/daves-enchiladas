/**
 * Turns the raw MidJourney exports in GFX/ into game-ready assets in public/gfx/.
 *
 *   npm run assets
 *
 * MidJourney can't produce transparency, so Dave and the logo come back sitting
 * on a flat backdrop. This script keys that backdrop out with a flood fill
 * seeded from the image border — flood fill rather than a global colour match,
 * so similar tones *inside* the artwork (the cream in the logo's distressing,
 * the whites of Dave's eyes) are never punched out.
 *
 * Re-run it any time the source art in GFX/ changes.
 */

import sharp from 'sharp'
import { execFileSync } from 'node:child_process'
import { copyFile, mkdir, readdir, stat } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
// Lowercase, matching the directory on disk. macOS wouldn't care; Linux would.
const SRC = resolve(ROOT, 'gfx')
const OUT = resolve(ROOT, 'public/gfx')
const MUSIC_SRC = resolve(ROOT, 'music')
const AUDIO_OUT = resolve(ROOT, 'public/audio')

// Which source files are current. Swap these lines to change them.
const BACKGROUND_SRC = 'daves-enchilada-world-2.png'
const DAVE_SRC = 'grandpa-daves-plate.png'
const LOGO_SRC = 'daves-enchilada-logo.png'

// How far a neighbouring pixel may drift from the pixel the fill arrived from.
// Small, so the fill stops dead at Dave's black outline and the logo's border.
const LOCAL_DELTA = 22
// Hard ceiling on drift from the original seed colour. This is only a runaway
// guard — the real protection against eating the artwork is LOCAL_DELTA, since
// the fill can't cross Dave's black outline or the logo's border ring.
const SEED_DELTA = 150

function dist(a, b, c, d, e, f) {
  return Math.sqrt((a - d) ** 2 + (b - e) ** 2 + (c - f) ** 2)
}

/**
 * Flood-fills the flat backdrop from every border pixel and returns RGBA with
 * that region made transparent.
 */
function keyBackground(data, width, height) {
  const alpha = new Uint8Array(width * height).fill(255)
  const queue = []
  const seen = new Uint8Array(width * height)

  // Seed colour: the most common colour along the border, refined to the mean
  // of that colour bucket.
  //
  // Not the corner average — Dave's collar runs into the bottom two corners of
  // his source image, and averaging that dark red in with the green backdrop
  // produced a muddy seed that matched his skin instead of the background.
  const borderPixels = []
  for (let x = 0; x < width; x++) {
    borderPixels.push(y0(x, 0), y0(x, height - 1))
  }
  for (let y = 0; y < height; y++) {
    borderPixels.push(y0(0, y), y0(width - 1, y))
  }
  function y0(x, y) {
    return (y * width + x) * 4
  }

  const buckets = new Map()
  for (const i of borderPixels) {
    const key = ((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4)
    let bucket = buckets.get(key)
    if (!bucket) buckets.set(key, (bucket = { n: 0, r: 0, g: 0, b: 0 }))
    bucket.n++
    bucket.r += data[i]
    bucket.g += data[i + 1]
    bucket.b += data[i + 2]
  }
  const ranked = [...buckets.values()]
    .sort((a, b) => b.n - a.n)
    .map((b) => ({ n: b.n, c: [b.r / b.n, b.g / b.n, b.b / b.n] }))

  const best = ranked[0]
  const [sr, sg, sb] = best.c

  // A "transparent" PNG exported from an image editor sometimes arrives with
  // the transparency *checkerboard* painted into the pixels — two flat greys in
  // a regular pattern, and no alpha channel at all. A plain flood fill can't
  // cross between the two shades (they're ~79 apart, far beyond LOCAL_DELTA),
  // so it strands every other square around the subject.
  //
  // Detected narrowly — two distinct, light, near-neutral greys covering most
  // of the border — so this can never misfire on ordinary artwork sitting on a
  // coloured backdrop.
  const isFlatGrey = ({ c }) =>
    Math.abs(c[0] - c[1]) < 12 && Math.abs(c[1] - c[2]) < 12 && (c[0] + c[1] + c[2]) / 3 > 180
  const borderTotal = ranked.reduce((sum, b) => sum + b.n, 0)
  const checkerboard =
    ranked.length > 1 &&
    isFlatGrey(ranked[0]) &&
    isFlatGrey(ranked[1]) &&
    dist(...ranked[0].c, ...ranked[1].c) > 30 &&
    (ranked[0].n + ranked[1].n) / borderTotal > 0.6

  const bgColors = checkerboard ? [ranked[0].c, ranked[1].c] : [best.c]
  // The checkerboard is synthetic and perfectly flat, so it can be matched
  // tightly. Anything looser risks walking into the subject's white hair.
  const bgTolerance = checkerboard ? 16 : LOCAL_DELTA

  const push = (x, y, fromR, fromG, fromB) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return
    const p = y * width + x
    if (seen[p]) return
    const i = p * 4
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]

    // Accept either a small step from the pixel we arrived from (which walks
    // gradients), or a direct match against a known backdrop colour (which
    // hops between checkerboard squares).
    const matchesBackdrop = bgColors.some((c) => dist(r, g, b, c[0], c[1], c[2]) <= bgTolerance)
    if (!matchesBackdrop) {
      if (dist(r, g, b, fromR, fromG, fromB) > LOCAL_DELTA) return
      if (dist(r, g, b, sr, sg, sb) > SEED_DELTA) return
    }
    seen[p] = 1
    alpha[p] = 0
    queue.push(x, y, r, g, b)
  }

  // Seed from the border, but measured against the seed colour rather than
  // against each border pixel itself. Dave's shirt runs off the bottom edge of
  // his source image; self-seeding would treat those shirt pixels as backdrop
  // and let the fill climb straight up into his face.
  for (let x = 0; x < width; x++) {
    push(x, 0, sr, sg, sb)
    push(x, height - 1, sr, sg, sb)
  }
  for (let y = 0; y < height; y++) {
    push(0, y, sr, sg, sb)
    push(width - 1, y, sr, sg, sb)
  }

  while (queue.length) {
    const b = queue.pop()
    const g = queue.pop()
    const r = queue.pop()
    const y = queue.pop()
    const x = queue.pop()
    push(x + 1, y, r, g, b)
    push(x - 1, y, r, g, b)
    push(x, y + 1, r, g, b)
    push(x, y - 1, r, g, b)
  }

  // Erode one pixel inward. The source edges are anti-aliased against the old
  // backdrop, so without this every cutout keeps a faint halo of it.
  const eroded = alpha.slice()
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x
      if (!alpha[p]) continue
      const transparentNeighbour =
        (x > 0 && !alpha[p - 1]) ||
        (x < width - 1 && !alpha[p + 1]) ||
        (y > 0 && !alpha[p - width]) ||
        (y < height - 1 && !alpha[p + width])
      if (transparentNeighbour) eroded[p] = 0
    }
  }

  keepLargestComponent(eroded, width, height)

  const out = Buffer.alloc(width * height * 4)
  for (let p = 0; p < width * height; p++) {
    out[p * 4] = data[p * 4]
    out[p * 4 + 1] = data[p * 4 + 1]
    out[p * 4 + 2] = data[p * 4 + 2]
    out[p * 4 + 3] = eroded[p]
  }
  return out
}

/**
 * Drops every opaque island except the biggest one, in place.
 *
 * The flood fill stops wherever the backdrop stops looking like the backdrop,
 * which strands fragments the fill couldn't reach — a dark stain in the corner
 * of the logo's parchment, for instance. The real artwork is always a single
 * connected blob, so anything that isn't part of it is leftover background.
 */
function keepLargestComponent(alpha, width, height) {
  const label = new Int32Array(width * height).fill(-1)
  const sizes = []

  for (let start = 0; start < alpha.length; start++) {
    if (!alpha[start] || label[start] !== -1) continue
    const id = sizes.length
    let size = 0
    const stack = [start]
    label[start] = id
    while (stack.length) {
      const p = stack.pop()
      size++
      const x = p % width
      const y = (p / width) | 0
      if (x > 0 && alpha[p - 1] && label[p - 1] === -1) (label[p - 1] = id), stack.push(p - 1)
      if (x < width - 1 && alpha[p + 1] && label[p + 1] === -1)
        (label[p + 1] = id), stack.push(p + 1)
      if (y > 0 && alpha[p - width] && label[p - width] === -1)
        (label[p - width] = id), stack.push(p - width)
      if (y < height - 1 && alpha[p + width] && label[p + width] === -1)
        (label[p + width] = id), stack.push(p + width)
    }
    sizes.push(size)
  }

  if (sizes.length <= 1) return
  let biggest = 0
  for (let i = 1; i < sizes.length; i++) if (sizes[i] > sizes[biggest]) biggest = i
  for (let p = 0; p < alpha.length; p++) if (alpha[p] && label[p] !== biggest) alpha[p] = 0
}

/**
 * Cuts the subject out with Vision's foreground segmentation (tools/matte.swift)
 * and caches the result, because the run takes about a minute.
 *
 * The colour flood fill below handles flat illustration on a flat backdrop. It
 * cannot handle a photograph: Dave's white plate is the same colour as the white
 * studio backdrop, and the gap framed by his arms is enclosed, so a fill seeded
 * from the border can never reach it. Segmentation identifies the subject
 * instead of matching colours, which solves both.
 *
 * macOS only. If it isn't available the caller falls back to colour keying.
 */
async function matte(inputPath) {
  const cacheDir = resolve(SRC, '.matted')
  const cached = `${cacheDir}/${basename(inputPath)}`

  try {
    const [source, existing] = await Promise.all([stat(inputPath), stat(cached)])
    if (existing.mtimeMs >= source.mtimeMs) return cached
  } catch {
    // No cache yet, or the source is newer — fall through and regenerate.
  }

  await mkdir(cacheDir, { recursive: true })
  const script = resolve(ROOT, 'tools/matte.swift')
  console.log(`    segmenting ${basename(inputPath)} (about a minute)…`)
  execFileSync('swift', [script, inputPath, cached], { stdio: ['ignore', 'pipe', 'pipe'] })
  return cached
}

/**
 * Does this image already carry a real alpha channel, as opposed to being flat
 * artwork sitting on a backdrop we have to key out?
 */
async function alreadyCutOut(inputPath) {
  const meta = await sharp(inputPath).metadata()
  if (!meta.hasAlpha) return false
  const stats = await sharp(inputPath).stats()
  const alpha = stats.channels[stats.channels.length - 1]
  // A PNG can carry an alpha channel that's entirely opaque; only treat it as
  // pre-cut if something in it is actually transparent.
  return alpha.min < 16
}

async function cutout(inputPath, outputPath, targetHeight, { segment = false } = {}) {
  if (segment) {
    try {
      inputPath = await matte(inputPath)
    } catch (error) {
      console.log(`    segmentation unavailable (${error.message.split('\n')[0]}) — colour keying`)
    }
  }

  const preCut = await alreadyCutOut(inputPath)

  let source
  if (preCut) {
    // Respect the existing alpha. Re-keying it would throw away clean,
    // anti-aliased edges and replace them with ones we guessed at.
    source = await sharp(inputPath).ensureAlpha().png().toBuffer()
  } else {
    const src = sharp(inputPath).ensureAlpha()
    const { width, height } = await src.metadata()
    const { data } = await src.raw().toBuffer({ resolveWithObject: true })
    source = await sharp(keyBackground(data, width, height), {
      raw: { width, height, channels: 4 },
    })
      .png()
      .toBuffer()
  }

  await sharp(source)
    .trim({ threshold: 1 }) // crop away the transparent margin
    .resize({ height: targetHeight, fit: 'inside', withoutEnlargement: true })
    .png({ compressionLevel: 9 })
    .toFile(outputPath)

  const meta = await sharp(outputPath).metadata()
  const how = preCut ? 'kept source alpha' : 'keyed backdrop'
  console.log(`  ${outputPath.split('/').pop()} — ${meta.width}x${meta.height} (${how})`)
}

// 2x the 720x1560 play area, so it stays sharp on retina phones.
const BG_WIDTH = 1440
const BG_HEIGHT = 3120

async function background(inputPath, outputPath) {
  // JPEG because it's photographic and needs no alpha.
  const src = await sharp(inputPath).metadata()
  await sharp(inputPath)
    .resize(BG_WIDTH, BG_HEIGHT, { fit: 'cover', position: 'centre' })
    .jpeg({ quality: 84, mozjpeg: true })
    .toFile(outputPath)

  const meta = await sharp(outputPath).metadata()
  const srcRatio = src.width / src.height
  const target = BG_WIDTH / BG_HEIGHT
  const note =
    Math.abs(srcRatio - target) > 0.005
      ? ` (source is ${srcRatio.toFixed(3)}, canvas is ${target.toFixed(3)} — cover-cropped ${
          srcRatio > target ? 'horizontally' : 'vertically'
        })`
      : ' (exact aspect match)'
  console.log(`  ${outputPath.split('/').pop()} — ${meta.width}x${meta.height}${note}`)
}

/**
 * Home-screen icons, built from the logo on a solid tile.
 *
 * They're flattened onto cream rather than left transparent on purpose: iOS
 * composites a transparent home-screen icon onto black, which would swallow the
 * logo's dark outer ring.
 */
async function icons(logoPath) {
  const TILE = '#f2e6d0'
  const sizes = [
    [180, `${OUT}/icon-180.png`], // apple-touch-icon — the one iOS actually uses
    [192, `${OUT}/icon-192.png`],
    [512, `${OUT}/icon-512.png`],
  ]

  for (const [size, path] of sizes) {
    const inner = Math.round(size * 0.88)
    const badge = await sharp(logoPath)
      .resize(inner, inner, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .toBuffer()

    await sharp({
      create: { width: size, height: size, channels: 4, background: TILE },
    })
      .composite([{ input: badge, gravity: 'centre' }])
      .png({ compressionLevel: 9 })
      .toFile(path)

    console.log(`  ${path.split('/').pop()} — ${size}x${size}`)
  }
}

// ---------------------------------------------------------------- audio

function ffmpeg(args) {
  return execFileSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', ...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

function hasFfmpeg() {
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

function duration(file) {
  const out = execFileSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file],
    { encoding: 'utf8' }
  )
  return parseFloat(out.trim())
}

/** Mean volume in dB over a window, via ffmpeg's volumedetect. */
function meanVolume(file, start, length) {
  let out = ''
  try {
    ffmpeg(['-ss', String(start), '-t', String(length), '-i', file, '-map', '0:a',
      '-af', 'volumedetect', '-f', 'null', '-'])
  } catch (error) {
    out = `${error.stdout ?? ''}${error.stderr ?? ''}`
  }
  // volumedetect reports on stderr, which execFileSync only surfaces on throw;
  // re-run capturing both streams when the first call succeeded quietly.
  if (!out) {
    out = execFileSync(
      'sh',
      ['-c',
        `ffmpeg -y -hide_banner -ss ${start} -t ${length} -i "${file}" -map 0:a -af volumedetect -f null - 2>&1`],
      { encoding: 'utf8' }
    )
  }
  const match = out.match(/mean_volume:\s*(-?[\d.]+) dB/)
  return match ? parseFloat(match[1]) : -Infinity
}

/**
 * Finds where a trailing fade-out begins, so a looping track doesn't dip in
 * volume and then snap back to full on the loop point.
 *
 * Returns the full duration when the track already ends at level.
 */
function fadeStart(file, total) {
  const reference = meanVolume(file, Math.max(0, total / 2 - 5), 10)
  const scanFrom = Math.max(0, total - 20)
  let lastLoud = total

  for (let t = scanFrom; t < total - 1; t += 1) {
    if (meanVolume(file, t, 1) >= reference - 6) lastLoud = Math.min(total, t + 1)
  }
  return lastLoud
}

async function music() {
  let files = []
  try {
    files = (await readdir(MUSIC_SRC)).filter((f) => /\.mp3$/i.test(f)).sort()
  } catch {
    console.log('  (no music/ folder — skipping audio)')
    return
  }
  if (!files.length) return

  await mkdir(AUDIO_OUT, { recursive: true })

  if (!hasFfmpeg()) {
    console.log('  ffmpeg not found — copying music through unprocessed')
    for (const f of files) await copyFile(`${MUSIC_SRC}/${f}`, `${AUDIO_OUT}/${f}`)
    return
  }

  for (const f of files) {
    const input = `${MUSIC_SRC}/${f}`
    const output = `${AUDIO_OUT}/${f}`
    const total = duration(input)
    const end = fadeStart(input, total)
    const trimmed = total - end

    // -vn drops the embedded cover art, which is pure weight in a game asset.
    // -q:a 5 is ~130kbps VBR stereo: transparent enough for background music at
    //  roughly two thirds the size. The short fades stop the trim from clicking.
    ffmpeg([
      '-i', input,
      '-t', String(end),
      '-vn',
      '-af', `afade=t=in:st=0:d=0.02,afade=t=out:st=${Math.max(0, end - 0.06).toFixed(3)}:d=0.06`,
      '-c:a', 'libmp3lame', '-q:a', '5',
      output,
    ])

    const note = trimmed > 0.5 ? `, trimmed ${trimmed.toFixed(1)}s of fade-out` : ''
    console.log(`  ${f} — ${end.toFixed(1)}s${note}`)
  }
}

await mkdir(OUT, { recursive: true })
console.log('Preparing assets:')
await background(`${SRC}/${BACKGROUND_SRC}`, `${OUT}/background.jpg`)
await cutout(`${SRC}/${DAVE_SRC}`, `${OUT}/dave.png`, 700, { segment: true })
await cutout(`${SRC}/${LOGO_SRC}`, `${OUT}/logo.png`, 560)
await icons(`${OUT}/logo.png`)
await music()
console.log('Done.')
