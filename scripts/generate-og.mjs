/**
 * Generates public/og-image.png (1200x630) — a tiny pastel island scene with
 * pixel-font text — using nothing but node:zlib. No image libraries needed.
 */
import { deflateSync } from 'node:zlib'
import { writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const W = 1200
const H = 630
const px = new Uint8Array(W * H * 4)

// ---------------------------------------------------------------------------
// Tiny raster helpers
// ---------------------------------------------------------------------------
const hex = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255]
const lerp = (a, b, t) => a + (b - a) * t

function set(x, y, [r, g, b], a = 1) {
  if (x < 0 || y < 0 || x >= W || y >= H) return
  const i = (y * W + x) * 4
  px[i] = lerp(px[i], r, a)
  px[i + 1] = lerp(px[i + 1], g, a)
  px[i + 2] = lerp(px[i + 2], b, a)
  px[i + 3] = 255
}

function ellipse(cx, cy, rx, ry, color, soft = 1.5) {
  for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++) {
    for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
      const d = Math.hypot((x - cx) / rx, (y - cy) / ry)
      if (d < 1) set(x, y, color)
      else if (d < 1 + soft / Math.min(rx, ry)) set(x, y, color, 0.4)
    }
  }
}

function glow(cx, cy, r, color, strength = 0.9) {
  for (let y = Math.floor(cy - r); y <= cy + r; y++) {
    for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const d = Math.hypot(x - cx, y - cy) / r
      if (d < 1) set(x, y, color, (1 - d) ** 2 * strength)
    }
  }
}

function triangle(cx, baseY, halfW, height, color) {
  for (let y = 0; y < height; y++) {
    const w = halfW * (y / height)
    for (let x = Math.round(cx - w); x <= cx + w; x++) set(x, Math.round(baseY - height + y), color)
  }
}

function rect(x0, y0, w, h, color) {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) set(x, y, color)
}

// ---------------------------------------------------------------------------
// Scene
// ---------------------------------------------------------------------------
const SKY_TOP = hex(0xffd9b3)
const SKY_MID = hex(0xe3ccf0)
const SKY_BOT = hex(0xbfe3f2)
const WATER = hex(0x7ec8e3)
const WATER_DEEP = hex(0x63b2d6)
const SAND = hex(0xf2e0b4)
const GRASS = hex(0x8fd0a0)
const GRASS_DARK = hex(0x74bc8c)
const TRUNK = hex(0xa8795c)
const INK = hex(0x3b3554)
const CREAM = hex(0xfff1dd)
const ROOF = hex(0xe0917a)

const HORIZON = 420
for (let y = 0; y < H; y++) {
  let c
  if (y < HORIZON) {
    const t = y / HORIZON
    c =
      t < 0.55
        ? SKY_TOP.map((v, i) => lerp(v, SKY_MID[i], t / 0.55))
        : SKY_MID.map((v, i) => lerp(v, SKY_BOT[i], (t - 0.55) / 0.45))
  } else {
    const t = (y - HORIZON) / (H - HORIZON)
    c = WATER.map((v, i) => lerp(v, WATER_DEEP[i], t))
  }
  for (let x = 0; x < W; x++) set(x, y, c)
}

glow(950, 110, 130, hex(0xfff3d0), 1)
ellipse(950, 110, 42, 42, hex(0xfff8e0))

// water sparkles
let seed = 7
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
for (let i = 0; i < 90; i++) {
  const x = Math.floor(rand() * W)
  const y = HORIZON + 12 + Math.floor(rand() * (H - HORIZON - 24))
  rect(x, y, 8 + Math.floor(rand() * 14), 2, hex(0xd8f0f8))
}

// island
ellipse(600, 455, 330, 78, SAND)
ellipse(600, 447, 292, 62, GRASS)
ellipse(520, 452, 120, 30, GRASS_DARK)

// trees
for (const [tx, s] of [
  [360, 1.1],
  [430, 0.8],
  [800, 1.0],
  [860, 0.75],
  [745, 0.6],
]) {
  rect(
    Math.round(tx - 4 * s),
    Math.round(450 - 26 * s),
    Math.round(8 * s),
    Math.round(16 * s),
    TRUNK,
  )
  triangle(tx, 456 - 30 * s, 26 * s, 44 * s, GRASS_DARK)
  triangle(tx, 442 - 34 * s, 20 * s, 34 * s, GRASS)
}

// hut
rect(620, 408, 64, 40, CREAM)
triangle(652, 410, 44, 26, ROOF)
rect(644, 424, 14, 24, hex(0x8a6a52))

// character + halo (wanderer: dark head with glowing eyes, red-gold cape)
glow(560, 440, 34, hex(0xfff0c8), 0.9)
ellipse(560, 437, 10, 11, hex(0xc75d5c))
rect(551, 445, 19, 3, hex(0xe3b64f))
ellipse(560, 421, 7, 7, hex(0x2a1c14))
ellipse(557, 421, 1.8, 2, hex(0xfff8e6))
ellipse(563, 421, 1.8, 2, hex(0xfff8e6))

// ---------------------------------------------------------------------------
// Pixel-font text (5x7)
// ---------------------------------------------------------------------------
const FONT = {
  A: [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  B: [0x1e, 0x11, 0x11, 0x1e, 0x11, 0x11, 0x1e],
  C: [0x0e, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0e],
  D: [0x1e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1e],
  E: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f],
  F: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x10],
  G: [0x0e, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0e],
  H: [0x11, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  I: [0x0e, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e],
  J: [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0c],
  K: [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11],
  L: [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1f],
  M: [0x11, 0x1b, 0x15, 0x15, 0x11, 0x11, 0x11],
  N: [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
  O: [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  P: [0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10, 0x10],
  R: [0x1e, 0x11, 0x11, 0x1e, 0x14, 0x12, 0x11],
  S: [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e],
  T: [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  U: [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  V: [0x11, 0x11, 0x11, 0x11, 0x11, 0x0a, 0x04],
  W: [0x11, 0x11, 0x11, 0x15, 0x15, 0x1b, 0x11],
  Y: [0x11, 0x11, 0x0a, 0x04, 0x04, 0x04, 0x04],
  '-': [0x00, 0x00, 0x00, 0x0e, 0x00, 0x00, 0x00],
  ' ': [0, 0, 0, 0, 0, 0, 0],
}

function text(str, x0, y0, scale, color, shadow) {
  let x = x0
  for (const ch of str) {
    const glyph = FONT[ch] ?? FONT[' ']
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 5; col++) {
        if (glyph[row] & (1 << (4 - col))) {
          if (shadow) rect(x + col * scale + 2, y0 + row * scale + 2, scale, scale, shadow)
          rect(x + col * scale, y0 + row * scale, scale, scale, color)
        }
      }
    }
    x += 6 * scale
  }
}

const textWidth = (str, scale) => (str.length * 6 - 1) * scale
const NAME = 'HENDRA ARFIANSYAH'
const SUB = 'SOFTWARE ENGINEER - PORTFOLIO ISLAND'
text(NAME, Math.round((W - textWidth(NAME, 7)) / 2), 118, 7, INK, hex(0xfff1dd))
text(SUB, Math.round((W - textWidth(SUB, 3)) / 2), 218, 3, hex(0x5c5478))

// ---------------------------------------------------------------------------
// PNG encoding
// ---------------------------------------------------------------------------
const crcTable = new Int32Array(256).map((_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c
})
function crc32(buf) {
  let c = -1
  for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8)
  return (c ^ -1) >>> 0
}
function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}

const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(W, 0)
ihdr.writeUInt32BE(H, 4)
ihdr[8] = 8 // bit depth
ihdr[9] = 6 // RGBA

const raw = Buffer.alloc(H * (W * 4 + 1))
for (let y = 0; y < H; y++) {
  raw[y * (W * 4 + 1)] = 0 // filter: none
  Buffer.from(px.buffer, y * W * 4, W * 4).copy(raw, y * (W * 4 + 1) + 1)
}

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
])

const out = fileURLToPath(new URL('../public/og-image.png', import.meta.url))
mkdirSync(fileURLToPath(new URL('../public', import.meta.url)), { recursive: true })
writeFileSync(out, png)
console.log(`og-image.png written (${(png.length / 1024).toFixed(1)} KiB)`)
