import { faces, type Face } from './faces'

export { faces }

type Pt = [number, number]
type Shape = { pts: Pt[]; closed: boolean }

const INK = '#1d1d1d'
const BEAK = '#f2a33a'
const BONE = '#ece0c4'
const PAPER = '#eeeae4'
export const ACCESSORIES = ['grin', '-', 'blush', 'glasses', 'bow', 'hat', 'flower', 'mustache', 'bandaid', 'sunglasses', 'crown', 'closed', 'angry', 'sad', 'tongue', 'wink', 'hearteyes', 'surprised', 'sleepy', 'fedora', 'cowboy', 'bowtie', 'skeptical', 'freckles', 'open', 'smirk'] as const
export const MOUTHS = ['tongue', 'open', 'smirk', 'grin']
export const TONGUED: Face['snout'][] = ['flat', 'short', 'long', 'mole', 'mouth', 'ape', 'dog', 'muzzle', 'pig', 'rostrum', 'reptile']

const hash = (s: string) => {
  let h = 2166136261
  for (const c of s) h = Math.imul(h ^ c.codePointAt(0)!, 16777619)
  return h >>> 0
}

const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const mix = (a: string, b: string, t: number) => {
  const [x, y] = [rgb(a), rgb(b)]
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')
}
const luminance = (hex: string) => {
  const [r, g, b] = rgb(hex)
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
}
const dark = (hex: string) => luminance(hex) < 0.3
const dim = (hex: string) => luminance(hex) < 0.36


const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
const dist = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1])
const steps = (length: number) => Math.max(2, Math.ceil(length / 1.2))

function trace(d: string): Shape {
  const tokens = d.match(/[MLHVQCZ]|-?\d*\.?\d+/g)!
  const pts: Pt[] = []
  let i = 0
  let cmd = ''
  let cur: Pt = [0, 0]
  let closed = false
  const num = () => Number(tokens[i++])
  const add = (at: (t: number) => Pt, length: number) => {
    const n = steps(length)
    for (let k = 1; k <= n; k++) pts.push(at(k / n))
  }
  while (i < tokens.length) {
    if (/[A-Z]/.test(tokens[i])) cmd = tokens[i++]
    const from = cur
    if (cmd === 'M') {
      cur = [num(), num()]
      pts.push(cur)
    } else if (cmd === 'L' || cmd === 'H' || cmd === 'V') {
      cur = cmd === 'H' ? [num(), from[1]] : cmd === 'V' ? [from[0], num()] : [num(), num()]
      const to = cur
      add((t) => lerp(from, to, t), dist(from, to))
    } else if (cmd === 'Q') {
      const c: Pt = [num(), num()]
      const to: Pt = (cur = [num(), num()])
      add((t) => lerp(lerp(from, c, t), lerp(c, to, t), t), dist(from, c) + dist(c, to))
    } else if (cmd === 'C') {
      const c1: Pt = [num(), num()]
      const c2: Pt = [num(), num()]
      const to: Pt = (cur = [num(), num()])
      const q = (t: number) => [lerp(from, c1, t), lerp(c1, c2, t), lerp(c2, to, t)] as const
      add((t) => {
        const [a, b, c] = q(t)
        return lerp(lerp(a, b, t), lerp(b, c, t), t)
      }, dist(from, c1) + dist(c1, c2) + dist(c2, to))
    } else if (cmd === 'Z') {
      closed = true
      break
    }
  }
  if (closed && dist(pts[0], pts.at(-1)!) < 0.01) pts.pop()
  return { pts, closed }
}

const ellipse = (cx: number, cy: number, rx: number, ry: number, rotate = 0): Shape => {
  const n = steps(Math.PI * (rx + ry))
  const r = (rotate * Math.PI) / 180
  const pts = Array.from({ length: n }, (_, k): Pt => {
    const a = (k / n) * Math.PI * 2
    const [x, y] = [rx * Math.cos(a), ry * Math.sin(a)]
    return [cx + x * Math.cos(r) - y * Math.sin(r), cy + x * Math.sin(r) + y * Math.cos(r)]
  })
  return { pts, closed: true }
}
const circle = (cx: number, cy: number, r: number) => ellipse(cx, cy, r, r)
const flip = (s: Shape): Shape => ({ ...s, pts: s.pts.map(([x, y]): Pt => [100 - x, y]) })
const shift = (s: Shape, dy: number): Shape => ({ ...s, pts: s.pts.map(([x, y]): Pt => [x, y + dy]) })
const pair = (s: Shape) => [s, flip(s)]
const toD = (s: Shape) => `M${s.pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}${s.closed ? 'Z' : ''}`

function makePen(seed: number, outline: boolean, paper: string, wobbly: boolean, bold: boolean) {
  const rand = random(seed)
  let offset = 0
  const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }
  const path = (s: Shape, attrs: string) => {
    if (offset) s = shift(s, offset)
    for (const [x, y] of s.pts) {
      box.x0 = Math.min(box.x0, x)
      box.y0 = Math.min(box.y0, y)
      box.x1 = Math.max(box.x1, x)
      box.y1 = Math.max(box.y1, y)
    }
    return `<path d="${toD(s)}" ${attrs}/>`
  }
  const fill = (s: Shape, color: string, extra = '') => path(s, `fill="${color}"${extra}`)
  const heavy = (width: number) => (width < 1.3 ? width * 1.5 : Math.max(width, 2.2))
  const line = (s: Shape, width: number, color: string, inside = 'none') =>
    path(s, `fill="${inside}" stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"`)

  function brush(s: Shape, width: number): Shape {
    let pts = s.pts
    if (s.closed) {
      const k = wobbly ? Math.floor(rand() * pts.length) : 0
      const loop = [...pts.slice(k), ...pts.slice(0, k)]
      pts = [...loop, ...loop.slice(0, Math.ceil(loop.length * 0.08) + 1)]
    }
    const n = pts.length
    let length = 0
    for (let i = 1; i < n; i++) length += dist(pts[i - 1], pts[i])
    const wobble = wobbly ? Math.min(1, length / 40) : 0
    const [f1, f2, p1, p2, p3] = [1 + rand() * 1.5, 3 + rand() * 3, rand() * 7, rand() * 7, rand() * 7]
    const left: Pt[] = []
    const right: Pt[] = []
    pts.forEach((p, i) => {
      const t = i / (n - 1)
      const a = pts[Math.max(0, i - 1)]
      const b = pts[Math.min(n - 1, i + 1)]
      const d = dist(a, b) || 1
      const [nx, ny] = [-(b[1] - a[1]) / d, (b[0] - a[0]) / d]
      const off = wobble * (0.45 * Math.sin(2 * Math.PI * f1 * t + p1) + 0.2 * Math.sin(2 * Math.PI * f2 * t + p2))
      const taper = Math.sqrt(Math.max(0, Math.min(1, t / 0.12, (1 - t) / 0.12)))
      const half = (width / 2) * (0.25 + 0.75 * taper) * (wobbly ? 0.85 + 0.25 * Math.sin(4 * Math.PI * t + p3) : 1)
      const c: Pt = [p[0] + nx * off, p[1] + ny * off]
      left.push([c[0] + nx * half, c[1] + ny * half])
      right.push([c[0] - nx * half, c[1] - ny * half])
    })
    return { pts: [...left, ...right.reverse()], closed: true }
  }

  function rough(s: Shape): Shape {
    if (!wobbly) return s
    const n = s.pts.length
    let length = 0
    for (let i = 0; i < n; i++) length += dist(s.pts[i], s.pts[(i + 1) % n])
    const amount = 0.6 * Math.min(1, length / 30)
    const [f1, f2, p1, p2] = [2 + Math.floor(rand() * 2), 4 + Math.floor(rand() * 3), rand() * 7, rand() * 7]
    const pts = s.pts.map((p, i): Pt => {
      const a = s.pts[(i - 1 + n) % n]
      const b = s.pts[(i + 1) % n]
      const d = dist(a, b) || 1
      const t = i / n
      const off = amount * (0.7 * Math.sin(2 * Math.PI * f1 * t + p1) + 0.3 * Math.sin(2 * Math.PI * f2 * t + p2))
      return [p[0] - ((b[1] - a[1]) / d) * off, p[1] + ((b[0] - a[0]) / d) * off]
    })
    return { pts, closed: true }
  }

  const ink = (s: Shape, width: number) => fill(brush(s, width), INK)
  const pen = {
    outline,
    bold,
    rough,
    box,
    fill,
    at: (dy: number, draw: () => string) => {
      offset = dy
      const svg = draw()
      offset = 0
      return svg
    },
    solid: (s: Shape, color: string, width = 1.8) =>
      bold && width ? line(rough(s), heavy(width), INK, outline ? paper : color) : fill(rough(s), outline ? paper : color) + ink(s, width),
    paint: (s: Shape, color: string) => (!outline ? fill(rough(s), color) : bold ? line(s, 1.5, INK) : ink(s, 1)),
    stroke: (s: Shape, width: number, color = INK) => (bold ? line(s, heavy(width), outline ? INK : color) : fill(brush(s, width), outline ? INK : color)),
    thick: (s: Shape, width: number, color: string) =>
      bold ? line(s, width + 2.4, INK) + line(s, width, outline ? paper : color) : pen.solid(brush(s, width), color, 1.3),
    blot: (cx: number, cy: number, rx: number, ry = rx) =>
      bold ? fill(ellipse(cx, cy, rx * 1.15, ry * 1.15), INK) : fill(wobbly ? rough(ellipse(cx, cy, rx * (0.9 + rand() * 0.2), ry * (0.9 + rand() * 0.2), rand() * 180)) : ellipse(cx, cy, rx, ry), INK),
  }
  return pen
}

type Pen = ReturnType<typeof makePen>


const amphibianHead =
  'M18 60C18 50 24 45 29 43C28 36 33 34 37 34C42 34 46 37 46 42C48 41.5 52 41.5 54 42C54 37 58 34 63 34C67 34 72 36 71 43C76 45 82 50 82 60C82 74 68 80 50 80C32 80 18 74 18 60Z'

const STALK_EYE = { x: 15, y: 30 }

const HEADS: Record<Face['head'], { shape: () => Shape; top: number; eyeY: number; eyeX: number }> = {
  mammal: { shape: () => ellipse(50, 56, 28, 25), top: 31, eyeY: 52, eyeX: 10 },
  bird: { shape: () => circle(50, 54, 26), top: 28, eyeY: 50, eyeX: 10 },
  fish: { shape: () => ellipse(50, 56, 26, 25), top: 31, eyeY: 50, eyeX: 13 },
  horse: { shape: () => trace('M50 30C66 30 73 40 72 52C71 62 65 69 64 77C63 86 37 86 36 77C35 69 29 62 28 52C27 40 34 30 50 30Z'), top: 30, eyeY: 48, eyeX: 12 },
  seahorse: { shape: () => trace('M50 30C63 30 69 39 68 50C67 59 61 64 58 70C56 74 44 74 42 70C39 64 33 59 32 50C31 39 37 30 50 30Z'), top: 30, eyeY: 47, eyeX: 10.5 },
  turtle: { shape: () => trace('M50 32C68 32 77 45 76 58C75 71 63 81 50 82C37 81 25 71 24 58C23 45 32 32 50 32Z'), top: 32, eyeY: 53, eyeX: 12 },
  squid: { shape: () => trace('M50 10C53 14 56 18 58 22L71 20L64 36C66 42 67 49 67 56C67 70 60 78 50 78C40 78 33 70 33 56C33 49 34 42 36 36L29 20L42 22C44 18 47 14 50 10Z'), top: 10, eyeY: 58, eyeX: 9 },
  croc: { shape: () => trace('M50 35C68 35 82 42 80 54C78 66 62 78 50 78C38 78 22 66 20 54C18 42 32 35 50 35Z'), top: 35, eyeY: 50, eyeX: 10 },
  platypus: { shape: () => ellipse(50, 56, 30, 21), top: 35, eyeY: 50, eyeX: 13 },
  puffer: { shape: () => circle(50, 56, 25), top: 31, eyeY: 50, eyeX: 10 },
  angler: { shape: () => trace('M50 35C70 35 81 46 81 60C81 74 69 81 50 81C31 81 19 74 19 60C19 46 30 35 50 35Z'), top: 35, eyeY: 46, eyeX: 11 },
  reptile: {
    shape: () => trace('M50 35C68 35 82 42 80 54C78 66 62 78 50 78C38 78 22 66 20 54C18 42 32 35 50 35Z'),
    top: 35,
    eyeY: 50,
    eyeX: 14,
  },
  amphibian: { shape: () => trace(amphibianHead), top: 35, eyeY: 44, eyeX: 13 },
  bug: { shape: () => circle(50, 56, 22), top: 34, eyeY: 52, eyeX: 9 },
  ray: {
    shape: () => trace('M50 32C58 40 72 48 84 54Q87 57 83 60C72 66 60 74 52 79Q50 80 48 79C40 74 28 66 17 60Q13 57 16 54C28 48 42 40 50 32Z'),
    top: 32,
    eyeY: 43,
    eyeX: 6.5,
  },
  eel: { shape: () => ellipse(50, 58, 17, 26), top: 32, eyeY: 48, eyeX: 8 },
  smallbug: { shape: () => ellipse(50, 60, 15, 16), top: 44, eyeY: 57, eyeX: 6.5 },
  crab: {
    shape: () => trace('M50 38C60 38 70 39 76 43L80 42L79 47L82 48L80 53C79 63 68 75 50 77C32 75 21 63 20 53L18 48L21 47L20 42L24 43C30 39 40 38 50 38Z'),
    top: 38,
    eyeY: 46,
    eyeX: 11,
  },
  blob: { shape: () => trace('M24 70C24 34 76 34 76 70C76 80 24 80 24 70Z'), top: 44, eyeY: 58, eyeX: 9 },
  mollusk: { shape: () => trace('M24 52C24 88 76 88 76 52C76 42 24 42 24 52Z'), top: 44, eyeY: 56, eyeX: 10 },
  star: {
    shape: () => {
      const at = (deg: number, r: number) => `${50 + Math.cos((deg * Math.PI) / 180) * r} ${60 + Math.sin((deg * Math.PI) / 180) * r}`
      const arms = [-90, -18, 54, 126, 198].map((deg) => `Q${at(deg, 62)} ${at(deg + 36, 20)}`).join('')
      return trace(`M${at(-126, 20)}${arms}Z`)
    },
    top: 21,
    eyeY: 58,
    eyeX: 8,
  },
}

function ears(pen: Pen, f: Face, inner: string) {
  const ear = (outer: Shape, hole: Shape) => pair(outer).map((s) => pen.solid(s, f.base)).join('') +
    pair(hole).map((s) => (pen.bold ? pen.solid(s, inner, 1.2) : pen.paint(s, inner))).join('')
  switch (f.ears) {
    case 'pointy':
      return ear(trace('M23 46L29 16L44 33Z'), trace('M28 39L30 24L38 33Z'))
    case 'tufts':
      return pair(trace('M32 39L22 17L29 23L30.5 15L37 25L45 32Z')).map((s) => pen.solid(s, f.base, 1.4)).join('')
    case 'tufted':
      return ear(trace('M23 46L29 16L44 33Z'), trace('M28 39L30 24L38 33Z')) +
        [...pair(trace('M29 15L27 7')), ...pair(trace('M29 15L32 8'))].map((s) => pen.stroke(s, 1.2)).join('')
    case 'dark':
      return pair(circle(31, 35, 10)).map((s) => pen.solid(s, f.accent)).join('')
    case 'round':
      return ear(circle(31, 35, 10), circle(31, 35, 5.5))
    case 'small':
      return ear(circle(32, 36, 6.5), circle(32, 36, 3.2))
    case 'long':
      return ear(ellipse(39, 20, 6.5, 19, -12), ellipse(39, 22, 3.2, 13, -12))
    case 'bat':
      return ear(trace('M31 42L21 19L45 32Z'), trace('M33 38L25.5 25L40.5 32.5Z'))
    case 'upright':
      return ear(trace('M35 39C33 29 35 19 39 12C43 19 47 28 46 34Z'), trace('M37.5 35C36.5 28 38 21 39.5 17C41.5 22 43.5 28 43 32Z'))
    case 'rose':
      return ear(trace('M35 37L42 32C38 26 32 22 27 23C23 24 20 28 21 32C24 30 28 30 31 33Z'), trace('M36.5 33.5C34 28.5 30.5 26 27.5 26.5C29.5 28.5 31 31 32 34Z')) +
        pair(trace('M27 23.5Q29.5 28 31.5 33')).map((s) => pen.stroke(s, 1)).join('')
    case 'side':
      return ear(trace('M30 44C24 38 14 37 10 42C14 47 24 50 30 47Z'), trace('M26 44.5C22 41.5 16 41 13.5 42.5C16 45 22 46.5 26 45.5Z'))
    default:
      return ''
  }
}

function pattern(pen: Pen, f: Face, eyeY: number, eyeX: number) {
  const paint = (s: Shape) => pen.paint(s, f.accent)
  switch (f.pattern) {
    case 'stripes':
      if (f.head === 'horse') {
        return ['M25 40Q36 39 44 35', 'M25 55Q35 56 43 60', 'M28 64Q36 65 42 69']
          .flatMap((d) => pair(trace(d)))
          .map((s) => pen.stroke(s, 3.4, f.accent))
          .join('')
      }
      return [trace('M50 29L50 41'), ...pair(trace('M19 50L33 52')), ...pair(trace('M20 60L31 61'))]
        .map((s) => pen.stroke(s, 3.2, f.accent))
        .join('')
    case 'spots':
      return [[36, 40, 3], [60, 36, 2.5], [66, 47, 3], [30, 55, 2.5], [52, 42, 2], [72, 60, 2.2]]
        .filter(([x, y, r]) => Math.hypot(Math.abs(x - 50) - eyeX, y - eyeY) > r + 4.5)
        .map(([x, y, r]) => paint(circle(x, y, r)))
        .join('')
    case 'mask':
      return paint(ellipse(50, eyeY, 31, 7.5))
    case 'patches':
      return pair(ellipse(50 - eyeX, eyeY + 1, 8, 9.5, 20)).map(paint).join('')
    case 'splotches':
      return [
        trace(`M${50 + eyeX - 7} ${eyeY - 9}C${50 + eyeX + 2} ${eyeY - 14} ${82} ${eyeY - 12} ${84} ${eyeY - 2}C${84} ${eyeY + 8} ${50 + eyeX + 6} ${eyeY + 10} ${50 + eyeX - 2} ${eyeY + 7}C${50 + eyeX - 9} ${eyeY + 4} ${50 + eyeX - 11} ${eyeY - 5} ${50 + eyeX - 7} ${eyeY - 9}Z`),
        trace('M40 31C46 29 52 32 51 37C50 41 43 42 39 39C36 37 37 32 40 31Z'),
        ellipse(25, eyeY + 10, 6, 5, 30),
      ].map(paint).join('')
    case 'blotches': {
      const blotch = (x: number, y: number, r: number, turn: number) =>
        trace(`M${[1, 0.8, 1.1, 0.85, 1.05].map((k, i) => {
          const a = ((i * 72 + turn) * Math.PI) / 180
          return `${x + Math.cos(a) * r * k} ${y + Math.sin(a) * r * k}`
        }).join('L')}Z`)
      return [[50, 37, 5.5, 10], [37, 40, 5, 40], [63, 40, 5, 70], [27, 54, 5, 20], [73, 54, 5, 55], [32, 69, 5.5, 5], [68, 69, 5.5, 35]]
        .map(([x, y, r, t]) => paint(blotch(x, y, r, t)))
        .join('')
    }
    case 'blaze':
      return paint(trace('M48.5 34C47.5 46 46 58 46.5 70L53.5 70C54 58 52.5 46 51.5 34Z'))
    case 'facedisc':
      return pair(circle(50 - eyeX, eyeY, 10.5)).map(paint).join('') +
        pair(circle(50 - eyeX, eyeY, 5.6)).map((s) => pen.solid(s, '#f2b632', 1.1)).join('')
    case 'cap':
      return paint(trace(`M14 ${eyeY - 4}Q50 ${eyeY - 12} 86 ${eyeY - 4}L86 0L14 0Z`))
    case 'bib':
      return paint(ellipse(50, eyeY + 14, 12.5, 11))
    case 'capbib':
      return paint(trace(`M14 ${eyeY - 4}Q50 ${eyeY - 12} 86 ${eyeY - 4}L86 0L14 0Z`)) + paint(ellipse(50, eyeY + 25, 14, 8))
    case 'eyestripe':
      return pair(trace(`M${50 - eyeX + 5} ${eyeY}L${50 - eyeX - 17} ${eyeY + 3}`)).map((s) => pen.stroke(s, 4.5, f.accent)).join('')
    case 'moustache':
      return pair(trace(`M${50 - eyeX - 4} ${eyeY + 1}Q${50 - eyeX} ${eyeY + 3} ${50 - eyeX + 3.5} ${eyeY + 1}Q${50 - eyeX + 3} ${eyeY + 11} ${50 - eyeX - 1} ${eyeY + 17}Q${50 - eyeX - 5} ${eyeY + 10} ${50 - eyeX - 4} ${eyeY + 1}Z`)).map(paint).join('')
    case 'warts':
      return [[29, 56, 3.4], [39, 64, 2.7], [26, 68, 3], [63, 57, 3.4], [73, 65, 2.7], [67, 73, 3], [50, 54, 2.4], [55, 72, 2.7], [35, 75, 2.4]]
        .map(([x, y, r]) => paint(circle(x, y, r)) + (pen.outline ? '' : pen.paint(circle(x - r * 0.35, y - r * 0.35, r * 0.35), mix(f.base, '#ffffff', 0.45))))
        .join('')
    case 'redeyes':
      return pair(circle(50 - eyeX, eyeY, 6)).map((s) => pen.solid(s, '#e0302a', 1.1)).join('')
    case 'eardrums':
      return pair(circle(50 - eyeX - 9, eyeY + 7, 4.8)).map((s) => pen.solid(s, mix(f.base, INK, 0.2), 1)).join('')
    case 'bands':
      return [
        trace('M10 52Q30 48 50 53Q70 58 90 52L90 58Q70 64 50 59Q30 54 10 58Z'),
        trace('M10 70Q30 66 50 71Q70 76 90 70L90 77Q70 83 50 78Q30 73 10 77Z'),
      ].map(paint).join('')
    case 'toucan':
      return paint(trace(`M14 ${eyeY + 6}Q30 ${eyeY + 2} 40 ${eyeY + 7}Q50 ${eyeY + 10} 60 ${eyeY + 7}Q70 ${eyeY + 2} 86 ${eyeY + 6}L86 100L14 100Z`)) +
        pair(circle(50 - eyeX, eyeY, 6.5)).map((s) => pen.solid(s, '#4aa3df', 1.1)).join('')
    case 'eyepatch':
      return paint(ellipse(50 + eyeX + 1, eyeY - 2, 9, 10.5, -15))
    case 'belly':
      return paint(ellipse(50, 80, 24, 14))
    case 'cheeks':
      return [...pair(ellipse(50 - eyeX - 5, eyeY + 10, 10, 7.5, 15)), ...pair(ellipse(50 - eyeX + 1, eyeY - 8, 3.5, 2.6))].map(paint).join('')
    case 'face':
      return paint(trace('M50 47C46 40 32 40 32 51C32 60 38 64 40 70C42 78 58 78 60 70C62 64 68 60 68 51C68 40 54 40 50 47Z'))
    case 'orca':
      return paint(ellipse(50, 74, 28, 12)) + pair(ellipse(50 - eyeX - 5, eyeY - 5, 7.5, 4.5, -25)).map(paint).join('')
    default:
      return ''
  }
}

function snout(pen: Pen, f: Face, muzzle: string, smirk = false): [string, number] {
  const lips = (d: string, width: number, l: number, r: number, y: number) =>
    pen.stroke(trace(smirk ? `M${l} ${y + 1}Q${r - 2} ${y + 3} ${r + 2} ${y - 3}` : d), width)
  const mouth = (y: number) => lips(`M45 ${y}Q47.5 ${y + 2.5} 50 ${y - 0.5}Q52.5 ${y + 2.5} 55 ${y}`, 1.3, 45, 55, y)
  const beakColors = { darkbeak: '#5a5a62', yellowbeak: '#f5cf3a', redbeak: '#e0453a', palebeak: BONE }
  const named = f.extras.find((e): e is keyof typeof beakColors => e in beakColors)
  const beakColor = named ? beakColors[named] : dark(f.base) ? beakColors.darkbeak : BEAK
  const beak = (d: string) => pen.solid(trace(d), beakColor, 1.5)
  switch (f.snout) {
    case 'flat':
      return [pen.blot(50, 60, 3, 2.2) + mouth(64), 64]
    case 'short':
      return [pen.solid(ellipse(50, 64, 11, 8), muzzle, 1.4) + pen.blot(50, 60.5, 3, 2.2) + mouth(65), 65]
    case 'long':
      return [pen.solid(ellipse(50, 68, 9, 12), muzzle, 1.4) + pen.blot(50, 73, 3.7, 2.7) + mouth(77), 77]
    case 'mole':
      return [pen.solid(ellipse(50, 63, 8, 10), muzzle, 1.4) + pen.solid(ellipse(50, 68, 5.5, 4.2), '#ef9aa8', 1.4) + mouth(74), 74]
    case 'trunk':
    case 'tapir': {
      const tapir = f.snout === 'tapir'
      const line = trace(tapir ? 'M50 56C50 64 50 70 51.5 75' : 'M50 54C50 70 50 79 56 84C62 88 69 85 69 77').pts
      const n = line.length
      const half = (i: number) => (tapir ? 5.5 : 5.8) - (tapir ? 1.6 : 3) * (i / (n - 1))
      const side = (k: number) => line.map(([x, y], i): Pt => {
        const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(n - 1, i + 1)]]
        const d = dist(a, b) || 1
        return [x - ((b[1] - a[1]) / d) * half(i) * k, y + ((b[0] - a[0]) / d) * half(i) * k]
      })
      const [left, right] = [side(1), side(-1)]
      const tube = { pts: [...left, ...[...right].reverse()], closed: true }
      const edge = pen.stroke({ pts: [...[...left].reverse(), ...right], closed: false }, 1.6)
      const wrinkles = (tapir ? [64, 68.5] : [64, 69, 74]).map((y) => pen.stroke(trace(`M${45.5 + (y - 64) * 0.1} ${y}Q50 ${y + 1.6} ${54.5 - (y - 64) * 0.05} ${y}`), 0.9)).join('')
      const [tx, ty] = line[n - 1]
      return [pen.solid(tube, dark(f.base) ? mix(f.base, '#ffffff', 0.15) : mix(f.base, INK, 0.08), 0) + edge + wrinkles + pen.blot(tx - 1.2, ty + 0.6, 1, 0.8) + pen.blot(tx + 1.4, ty + 0.2, 1, 0.8), 66]
    }
    case 'beak':
      return [beak('M43 59L57 59L50 71Z'), 64]
    case 'cone':
      return [beak('M42.5 58.5Q50 57 57.5 58.5Q55.5 65 50 68.5Q44.5 65 42.5 58.5Z'), 64]
    case 'thin':
      return [beak('M46 59.5L54 59.5L50 68Z'), 64]
    case 'stout':
      return [beak('M42 58L58 58Q56.5 67 50 75Q43.5 67 42 58Z'), 64]
    case 'probe':
      return [beak('M47.6 59L52.4 59L50.7 86Q50 87.2 49.3 86Z'), 64]
    case 'curved':
      return [
        beak('M41 57Q50 54.5 59 57Q60 66 54 70Q51.5 72 50 75.5Q48.5 72 46 70Q40 66 41 57Z') +
          pen.paint(trace('M47.6 71Q50 69.8 52.4 71Q51 73 50 75.5Q49 73 47.6 71Z'), mix(beakColor, INK, 0.6)),
        64,
      ]
    case 'hooked':
      return [
        beak('M43 57.5L57 57.5Q57.5 63 53 67Q51 69 50 72.5Q49 69 47 67Q42.5 63 43 57.5Z') +
          (f.extras.includes('darkbeak') ? pen.paint(trace('M43.9 58.3L56.1 58.3L55.6 60Q50 61.5 44.4 60Z'), '#f5cf3a') : '') +
          pen.paint(trace('M48 68.5Q50 67.5 52 68.5Q51 70.5 50 72.5Q49 70.5 48 68.5Z'), mix(beakColor, INK, 0.6)) +
          pen.stroke(trace('M44.5 60Q50 61.5 55.5 60'), 0.8),
        64,
      ]
    case 'spoon':
      return [beak('M46.5 58L53.5 58L52.5 71Q58 73 57.5 78.5Q56.5 84 50 84Q43.5 84 42.5 78.5Q42 73 47.5 71Z'), 64]
    case 'pouch':
      return [
        pen.solid(trace('M45.5 64Q44 80 50 87Q56 80 54.5 64Z'), mix(BEAK, '#ffffff', 0.45), 1.3) +
          beak('M45 58L55 58L51 85Q50 87.5 49 85Z'),
        64,
      ]
    case 'flamingo':
      return [
        pen.solid(trace('M44 57L56 57Q56 63 53 66L51 75Q50 77 49 75L47 66Q44 63 44 57Z'), '#f6dcdc', 1.4) +
          pen.paint(trace('M47.4 66.5L52.6 66.5L51 75Q50 77 49 75Z'), INK),
        64,
      ]
    case 'puffin':
      return [
        pen.solid(trace('M42 58L58 58L50 77Z'), '#f2683a', 1.5) +
          pen.paint(trace('M42.6 58.6L57.4 58.6L55.8 62.5L44.2 62.5Z'), '#7a8a9a') +
          pen.stroke(trace('M44.8 65.5Q50 67 55.2 65.5'), 1.2, '#f2c94a'),
        64,
      ]
    case 'gull':
      return [pen.solid(trace('M44 58L56 58L52.5 71.5Q50.5 75 48.5 72Z'), '#f5cf3a', 1.5) + pen.solid(ellipse(51.5, 67.3, 2, 1.8), '#e0453a', 0.8), 64]
    case 'longbeak':
      return [beak('M45.5 58L54.5 58L50 86Z'), 64]
    case 'bill':
      return [pen.solid(ellipse(50, 64, 11, 5.5), beakColor, 1.5) + pen.blot(47, 62, 0.9) + pen.blot(53, 62, 0.9), 66]
    case 'swan':
      return [pen.solid(ellipse(50, 65, 9.5, 5), '#f2803a', 1.5) + pen.solid(ellipse(50, 59.5, 4, 3.2), INK, 1.2) + pen.blot(47.5, 64, 0.8) + pen.blot(52.5, 64, 0.8), 67]
    case 'mouth':
      if (f.head === 'ray') return [lips('M46.5 50Q50 53 53.5 50', 1.2, 46.5, 53.5, 50), 51]
      return [lips('M44 64Q50 69 56 64', 1.5, 44, 56, 64), 65]
    case 'ape':
      return [pen.blot(47.8, 62, 1.1, 1.4) + pen.blot(52.2, 62, 1.1, 1.4) + lips('M41.5 68Q50 72 58.5 68', 1.4, 41.5, 58.5, 68), 69]
    case 'toucan':
      return [
        pen.solid(trace('M40 57Q50 52 60 57Q65 74 55 89Q49 95 45.5 88Q41 73 40 57Z'), '#f7c531', 1.5) +
          pen.paint(trace('M53 56Q59 56.5 60 58Q63.5 70 58 81Q60 69 56 58Z'), '#f2732a') +
          pen.paint(trace('M45.6 80Q51 82 57.6 79Q56 86 53 90.5Q49 94 46.5 89.5Q45 85 45.6 80Z'), INK) +
          pen.stroke(trace('M41.5 61.5Q51 63.5 59.5 59.5'), 1),
        69,
      ]
    case 'sucker': {
      const [cx, cy, r] = [50, 70, 5.5]
      const teeth = Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2
        const at = (rr: number, da: number) => `${cx + Math.cos(a + da) * rr} ${cy + Math.sin(a + da) * rr}`
        return pen.solid(trace(`M${at(r, -0.28)}L${at(r - 2.6, 0)}L${at(r, 0.28)}Z`), '#fff', 0.6)
      }).join('')
      return [pen.solid(circle(cx, cy, r), '#7a2a3a', 1.5) + teeth, cy]
    }
    case 'proboscis':
      return [
        pen.stroke(trace('M45 64Q50 68 55 64'), 1.4) +
          pen.stroke(trace('M50 69L50 81Q50 86 54.5 86Q58.5 86 58.5 82.5Q58.5 79.5 55.5 79.5Q53 79.5 53 82'), 1.4, dark(f.base) ? mix(f.base, '#ffffff', 0.55) : INK),
        65,
      ]
    case 'lips':
      return [
        pen.solid(trace('M41.5 64Q46 60.5 50 62Q54 60.5 58.5 64Q54 70.5 50 70Q46 70.5 41.5 64Z'), mix(f.base, '#ffffff', 0.35), 1.4) +
          pen.stroke(trace('M42.5 64.2Q50 66.2 57.5 64.2'), 1.2),
        64.5,
      ]
    case 'pout':
      return [pen.solid(ellipse(50, 66, 3.4, 2.8), mix(f.base, '#d9707f', 0.45), 1.3) + pen.blot(50, 66, 1.4, 1), 66]
    case 'sword':
      return [
        pen.solid(trace('M46.5 59Q50 57.5 53.5 59L50 93Z'), mix(f.base, '#ffffff', 0.35), 1.3) +
          pair(trace('M41 64Q43.5 66.5 46.5 65.5')).map((s) => pen.stroke(s, 1.3)).join(''),
        65,
      ]
    case 'saw': {
      const teeth = [66, 72, 78, 84].flatMap((y) => pair(trace(`M46.6 ${y}L43.8 ${y + 1.4}L46.7 ${y + 2.8}Z`))).map((s) => pen.solid(s, '#fff', 0.7)).join('')
      return [
        teeth + pen.solid(trace('M45.5 59Q50 57.5 54.5 59L53.3 91Q50 93.5 46.7 91Z'), mix(f.base, '#ffffff', 0.25), 1.3) +
          pair(trace('M40.5 64Q43 66.5 45.5 65.5')).map((s) => pen.stroke(s, 1.3)).join(''),
        65,
      ]
    }
    case 'tube': {
      const edge = 'M45.5 68L46.5 84Q43.5 86.5 44 89.5Q50 91.5 56 89.5Q56.5 86.5 53.5 84L54.5 68'
      const rings = [75, 80].map((y) => pen.stroke(trace(`M46.2 ${y}Q50 ${y + 1.4} 53.8 ${y}`), 0.9)).join('')
      const ridges = pair(trace('M35.5 56Q41 58.5 44 65')).map((s) => pen.stroke(s, 1.1, mix(f.base, INK, 0.4))).join('')
      return [
        ridges + pen.solid(trace(`${edge}Z`), f.base, 0) + pen.stroke(trace(edge), 1.6) + rings +
          pen.solid(ellipse(50, 89.6, 3, 1.5), mix(f.base, INK, 0.45), 1),
        90,
      ]
    }
    case 'needle':
      return [pen.stroke(trace('M46 63Q50 66 54 63'), 1.3) + pen.solid(trace('M48.9 66L51.1 66L50 91Z'), mix(f.base, '#ffffff', 0.3), 1), 64]
    case 'reptile':
    case 'snake': {
      const face = pen.blot(47, 59, 0.9) + pen.blot(53, 59, 0.9) + lips('M33 63Q50 74 67 63', 1.5, 33, 67, 63)
      const tongue = f.snout === 'snake' ? pen.stroke(trace('M50 69L50 77L47 81M50 77L53 81'), 1.1, '#d93a4a') : ''
      return [face + tongue, 68]
    }
    case 'jaw': {
      const edge = 'M35.5 63Q34.5 73 37 81Q41.5 88.5 50 88.5Q58.5 88.5 63 81Q65.5 73 64.5 63'
      const snout = pen.solid(trace(`${edge}Z`), f.base, 0) + pen.stroke(trace(edge), 1.6)
      const grinY = (x: number) => {
        const t = (x - 37) / 26
        return 79 + 14 * t * (1 - t)
      }
      const tooth = (x: number, dir: number) => pen.solid(trace(`M${x - 1.5} ${grinY(x)}L${x} ${grinY(x) + 3.2 * dir}L${x + 1.5} ${grinY(x)}Z`), '#fff', 0.6)
      const teeth = [...[40, 45, 50, 55, 60].map((x) => tooth(x, 1)), ...[42.5, 47.5, 52.5, 57.5].map((x) => tooth(x, -1))].join('')
      const brows = pair(trace('M33.5 46Q40 39.5 46.5 45.5')).map((s) => pen.stroke(s, 1.8)).join('')
      const grin = pen.stroke(trace('M37 79Q50 86 63 79'), 1.4)
      return [snout + teeth + grin + pen.blot(47, 73, 1.1, 0.8) + pen.blot(53, 73, 1.1, 0.8) + brows, 82]
    }
    case 'rostrum': {
      const beak = pen.solid(trace('M42.5 59Q50 56 57.5 59Q60 68 55.5 72.5Q50 75 44.5 72.5Q40 68 42.5 59Z'), muzzle, 1.5)
      const smile = lips('M43 65.5Q50 70.5 57 65.5', 1.3, 43, 57, 65.5)
      const blowhole = pen.stroke(trace('M47.5 37Q50 35.2 52.5 37'), 1.2)
      return [beak + smile + blowhole, 68]
    }
    case 'puffer':
      return [pen.solid(ellipse(50, 67, 4, 3.2), mix(f.base, INK, 0.15), 1.3) + pen.blot(50, 67, 1.8, 1.3), 67]
    case 'angler':
      return [pen.stroke(trace('M27 59Q50 77 73 59'), 1.8, mix(f.base, '#ffffff', 0.55)), 66]
    case 'horse':
      return [
        pen.solid(ellipse(50, 75, 12.5, 9), muzzle, 1.4) +
          pen.blot(45, 74, 1.4, 2.4) + pen.blot(55, 74, 1.4, 2.4) +
          pen.stroke(trace('M45.5 80.5Q50 82.5 54.5 80.5'), 1.2),
        81,
      ]
    case 'sheep':
      return [
        pen.stroke(trace('M46.5 68L50 71L53.5 68'), 1.3) +
          pen.stroke(trace('M50 71L50 74.5'), 1.3) +
          pen.stroke(trace('M43.5 73Q46.5 77.5 50 74.5Q53.5 77.5 56.5 73'), 1.4),
        75,
      ]
    case 'turtle':
      return [pen.blot(47.5, 62, 0.9) + pen.blot(52.5, 62, 0.9) + pen.stroke(trace('M35 68Q42.5 73 50 71Q57.5 73 65 68'), 1.5), 71]
    case 'walrus':
      return [
        pair(trace('M44 70Q42.5 80 45 88Q47.5 80 48.5 70Z')).map((s) => pen.solid(s, '#f6efdc', 1.2)).join('') +
          pair(ellipse(43.5, 67, 8, 6.5)).map((s) => pen.solid(s, muzzle, 1.4)).join('') +
          [[40, 65.5], [44, 64.5], [41, 69], [45, 68.5]].flatMap(([x, y]) => [pen.blot(x, y, 0.55), pen.blot(100 - x, y, 0.55)]).join('') +
          pen.blot(50, 61.5, 2.6, 1.8),
        74,
      ]
    case 'owl':
      return [beak('M46.8 55L53.2 55Q53.5 61 50 65Q47 61 46.8 55Z'), 64]
    case 'platypus':
      return [
        pen.solid(trace('M39.5 58Q50 55 60.5 58Q65 69 64.5 79Q58.5 87 50 87Q41.5 87 35.5 79Q35 69 39.5 58Z'), '#5a5a62', 1.6) +
          pen.blot(47, 63, 0.9, 0.7) + pen.blot(53, 63, 0.9, 0.7) +
          pen.stroke(trace('M38.5 78Q50 83 61.5 78'), 1.1, '#8a8a92'),
        80,
      ]
    case 'dog':
      return [
        pen.solid(ellipse(50, 66, 12, 9.5), muzzle, 1.4) +
          lips('M43 71Q46.5 75 50 72Q53.5 75 57 71', 1.3, 43, 57, 71) +
          pen.stroke(trace('M50 64L50 72'), 1.2) +
          pen.fill(pen.rough(trace('M44.5 60Q50 57.5 55.5 60Q55 64.5 50 65.5Q45 64.5 44.5 60Z')), INK),
        72,
      ]
    case 'muzzle':
      return [
        pen.solid(ellipse(50, 69, 15, 9.5), mix(f.base, '#e89aa3', 0.6), 1.6) +
          pen.blot(43.5, 67.5, 1.8, 2.4) + pen.blot(56.5, 67.5, 1.8, 2.4) +
          lips('M45 74.5Q50 76.5 55 74.5', 1.2, 45, 55, 74.5),
        75,
      ]
    case 'pig':
      return [
        pen.solid(ellipse(50, 63, 8.5, 6.5), mix(f.base, '#d9707f', 0.35), 1.5) +
          pen.blot(46.6, 63, 1.4, 2.1) + pen.blot(53.4, 63, 1.4, 2.1) +
          lips('M46.5 72.5Q50 74.5 53.5 72.5', 1.2, 46.5, 53.5, 72.5),
        72,
      ]
  }
}

function teeth(pen: Pen, f: Face, y: number) {
  switch (f.teeth) {
    case 'fangs':
      return pair(trace(`M45.5 ${y + 0.5}L47 ${y + 5}L48.5 ${y + 0.5}Z`)).map((s) => pen.solid(s, '#fff', 0.8)).join('')
    case 'chelicerae':
      return pair(ellipse(46.8, y + 7.5, 2.6, 3.2)).map((s) => pen.solid(s, mix(f.base, INK, 0.25), 1.2)).join('') +
        pair(trace(`M45.8 ${y + 10}L47 ${y + 13}L48.2 ${y + 9.8}Z`)).map((s) => pen.solid(s, '#fff', 0.7)).join('')
    case 'pincers':
      return pair(trace(`M41 ${y - 2}Q37 ${y + 7} 48 ${y + 8.5}Q41 ${y + 5} 44.5 ${y - 1}Z`)).map((s) => pen.solid(s, mix(f.accent, '#ffffff', 0.2), 1.1)).join('')
    case 'buck':
      return pen.solid(trace(`M47.3 ${y}L52.7 ${y}L52.7 ${y + 5}L47.3 ${y + 5}Z`), '#fff', 0.8) +
        pen.stroke(trace(`M50 ${y}L50 ${y + 5}`), 0.7)
    default:
      return ''
  }
}

function behind(pen: Pen, f: Face, extra: Face['extras'][number], top: number) {
  const solid = (s: Shape) => pen.solid(s, f.accent)
  switch (extra) {
    case 'stinger': {
      const tail = trace('M56 42C65 35 66 20 58 16C53 14 48 17 49 22').pts
      const segments = Array.from({ length: 9 }, (_, i) => {
        const [x, y] = tail[Math.round((i / 9) * (tail.length - 1))]
        return pen.solid(circle(x, y, 3.4 - i * 0.12), f.base, 1.2)
      })
      const [bx, by] = tail[tail.length - 1]
      return segments.join('') +
        pen.solid(ellipse(bx, by, 2.8, 2.5), f.accent, 1.2) +
        pen.solid(trace(`M${bx - 2.1} ${by + 0.8}Q${bx - 2.4} ${by + 4.8} ${bx - 4.8} ${by + 6.4}Q${bx - 1.2} ${by + 4.4} ${bx + 0.4} ${by + 2}Z`), mix(f.accent, INK, 0.4), 0.9)
    }
    case 'narrowwings':
      return pair(ellipse(24, 46, 5, 19, -58)).map((s) => pen.solid(s, '#e6f1fb', 1.2)).join('') +
        pair(trace('M41 50Q25 45 9 37')).map((s) => pen.stroke(s, 0.7, '#9db4c8')).join('')
    case 'wings':
      return [...pair(ellipse(27, 38, 8, 15, -40)), ...pair(ellipse(22, 55, 6, 10, -70))]
        .map((s) => pen.solid(s, '#e6f1fb', 1.2))
        .join('')
    case 'beard':
      return pen.solid(trace('M44.5 80C44 87 46.5 92 50.5 97C53 91 55.5 87 55.5 80Z'), mix(f.base, f.accent, 0.5), 1.5)
    case 'mane':
      return Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * Math.PI * 2
        return solid(circle(50 + Math.cos(a) * 27, 56 + Math.sin(a) * 25, 10))
      }).join('')
    case 'headspikes':
      return [[50, 0, 19], [40, -14, 15.5], [60, 14, 15.5], [31, -30, 11.5], [69, 30, 11.5]]
        .map(([x, lean, h]) => {
          const a = (lean * Math.PI) / 180
          const y = top + 4 + Math.abs(x - 50) * 0.12
          return pen.solid(trace(`M${x - 4.5} ${y}L${x + Math.sin(a) * h} ${y - Math.cos(a) * h}L${x + 4.5} ${y}Z`), f.base)
        })
        .join('')
    case 'plates':
      return [[50, 0, 16], [39, -16, 13], [61, 16, 13], [30, -32, 10], [70, 32, 10]]
        .map(([x, lean, h]) => {
          const a = (lean * Math.PI) / 180
          const y = top + 4 + Math.abs(x - 50) * 0.12
          const [tx, ty] = [x + Math.sin(a) * h, y - Math.cos(a) * h]
          return pen.solid(trace(`M${x - 5} ${y}Q${x - 6 + Math.sin(a) * h * 0.6} ${y - h * 0.6} ${tx} ${ty}Q${x + 6 + Math.sin(a) * h * 0.6} ${y - h * 0.6} ${x + 5} ${y}Z`), f.accent)
        })
        .join('')
    case 'prickles':
      return Array.from({ length: 22 }, (_, i) => {
        const a = (i / 22) * Math.PI * 2
        const at = (r: number, da: number) => `${50 + Math.cos(a + da) * r} ${56 + Math.sin(a + da) * r}`
        return solid(trace(`M${at(23, -0.1)}L${at(31.5, 0)}L${at(23, 0.1)}Z`))
      }).join('')
    case 'spikes':
      return Array.from({ length: 13 }, (_, i) => {
        const a = ((-200 + i * 18) * Math.PI) / 180
        const at = (r: number, da: number) => `${50 + Math.cos(a + da) * r} ${56 + Math.sin(a + da) * r}`
        return solid(trace(`M${at(22, -0.22)}L${at(40, 0)}L${at(22, 0.22)}Z`))
      }).join('')
    case 'snailshell': {
      const [cx, cy, r] = [63, 42, 20]
      const spiral: Shape = {
        pts: Array.from({ length: 60 }, (_, i): Pt => {
          const t = i / 59
          const a = Math.PI * (0.9 + 4.2 * t)
          return [cx + Math.cos(a) * r * (0.92 - 0.82 * t), cy + Math.sin(a) * r * (0.92 - 0.82 * t)]
        }),
        closed: false,
      }
      return solid(circle(cx, cy, r)) + pen.stroke(spiral, 1.3, mix(f.accent, INK, 0.5))
    }
    case 'stalkeyes':
      return pair(trace(`M41 52Q40 40 ${50 - STALK_EYE.x} ${STALK_EYE.y}`)).map((s) => pen.thick(s, 3.6, f.base)).join('') +
        pair(circle(50 - STALK_EYE.x, STALK_EYE.y, 5)).map((s) => pen.solid(s, f.base)).join('')
    case 'shell':
      return solid(ellipse(50, 50, 40, 34)) +
        [trace('M20 44Q50 28 80 44'), trace('M16 58Q50 42 84 58')].map((s) => pen.stroke(s, 1.4)).join('')
    case 'fins':
      return pair(trace('M29 56L13 44L17 66Z')).map(solid).join('') +
        ['M26 55L15.5 47', 'M26 56L15 55', 'M26 57L16 62'].flatMap((d) => pair(trace(d))).map((s) => pen.stroke(s, 0.9)).join('')
    case 'dorsal':
      return pen.solid(shift(trace('M44 36C45 28 50 19 57 15Q53 23 54.5 30L58.5 33.5Q56 34 56 36Z'), top - 31), mix(f.base, INK, 0.15))
    case 'flippers':
      return pair(ellipse(24, 66, 5.5, 12, -55)).map((s) => pen.solid(s, mix(f.base, INK, 0.15))).join('')
    case 'crest':
      return [ellipse(50, 28, 4, 10), ...pair(ellipse(43, 30, 3.5, 9, -25))].map((s) => solid(shift(s, top - 31))).join('')
    case 'coronet':
      return pen.solid(shift(trace('M44.5 34L44 25L41.5 21.5L45.5 23L47 18L49.5 22L52.5 16.5L53.5 22.5L57.5 20L55.5 25L55.5 34Z'), top - 31), f.accent)
    case 'bigcomb':
      return pen.solid(shift(trace('M38 33Q34.5 27 37.5 24Q39.5 21 42 24Q41 16 45.5 16Q48.5 16 48.5 20Q49 11 53.5 12Q57.5 13.5 56 19.5Q59 15 62 18Q64.5 21.5 61 25Q65 25 64.5 28.5Q64 32 61.5 33Z'), top - 31), '#e0453a')
    case 'comb':
      return pen.solid(shift(trace('M43.5 32Q42 27 45.5 27Q46.5 22.5 50 24Q53 20.5 55 25Q58.5 25 57 29.5Q57.5 31.5 56.5 32Z'), top - 31), '#e0453a')
    case 'topknot':
      return pen.stroke(shift(trace('M50 31Q48.5 20 54 16Q57.5 14 57 18'), top - 31), 2) +
        pen.solid(shift(ellipse(56.5, 17, 3.2, 2.3, -20), top - 31), f.accent, 1.1)
    case 'plumes':
      return [-150, -120, -90, -60, -30].map((deg) => {
        const a = (deg * Math.PI) / 180
        const [x, y] = [50 + Math.cos(a) * 19, 31 + Math.sin(a) * 19]
        return pen.stroke(shift(trace(`M50 31L${x} ${y}`), top - 31), 1, mix(f.base, INK, 0.3)) +
          pen.solid(shift(circle(x, y, 3.3), top - 31), f.accent, 1.1) +
          pen.paint(shift(circle(x, y, 1.4), top - 31), '#2a4a9a')
      }).join('')
    case 'neck':
      return pen.solid(trace('M44.5 74L44 90L56 90L55.5 74Z'), f.base)
    case 'arms':
      return ['M33 70Q20 78 15 71Q13 65 19 66', 'M40 75Q35 89 26 88Q21 86 24 81', 'M47 77Q47 91 40 93Q35 93 36 88']
        .flatMap((d) => pair(trace(d)))
        .map((s) => pen.thick(s, 6.5, f.base))
        .join('') +
        [[22, 74], [31, 85], [42, 88]].flatMap(([x, y]) => [circle(x, y, 1.1), circle(100 - x, y, 1.1)]).map((s) => pen.paint(s, mix(f.base, '#ffffff', 0.45))).join('')
    case 'tentacles':
      return [32, 41, 50, 59, 68].map((x) => pen.thick(trace(`M${x} 70Q${x - 4} 77 ${x} 84Q${x + 4} 90 ${x} 96`), 5, f.base)).join('')
    case 'fan': {
      const edge = Array.from({ length: 8 }, (_, i) => {
        const a = ((200 + i * 17.5) * Math.PI) / 180
        const b = ((200 + (i + 0.5) * 17.5) * Math.PI) / 180
        return `Q${50 + Math.cos(b) * 42} ${62 + Math.sin(b) * 42} ${50 + Math.cos(a + 0.305) * 38} ${62 + Math.sin(a + 0.305) * 38}`
      }).join('')
      const start = (200 * Math.PI) / 180
      const shell = trace(`M50 64L${50 + Math.cos(start) * 38} ${62 + Math.sin(start) * 38}${edge}Z`)
      const ridges = Array.from({ length: 7 }, (_, i) => {
        const a = ((200 + (i + 1) * 17.5) * Math.PI) / 180
        return pen.stroke(trace(`M50 62L${50 + Math.cos(a) * 38} ${62 + Math.sin(a) * 38}`), 1)
      }).join('')
      return pen.solid(shell, f.accent) + ridges
    }
    case 'batwings':
      return pair(trace('M36 48L7 24Q9 39 3 50Q13 48 16 58Q21 52 28 62Z')).map((s) => pen.solid(s, mix(f.base, INK, 0.25))).join('') +
        ['M34 48L7 25', 'M34 50L4 49', 'M34 52L16 57'].flatMap((d) => pair(trace(d))).map((s) => pen.stroke(s, 1)).join('')
    case 'feelers':
      return pair(trace(`M48 ${top + 4}L45.5 ${top - 7}`)).map((s) => pen.stroke(s, 1.2)).join('')
    case 'whips':
      return pair(trace(`M46 ${top + 6}C43 ${top - 12} 31 ${top - 21} 23 ${top - 14}C20 ${top - 11} 19 ${top - 5} 20 ${top + 1}`)).map((s) => pen.stroke(s, 1.3)).join('')
    case 'eightlegs': {
      const legs: [Pt, Pt, Pt][] = [[[34, 45], [24, 32], [14, 38]], [[31, 51], [19, 40], [10, 50]], [[31, 58], [18, 50], [10, 64]], [[34, 65], [22, 61], [15, 76]]]
      const hairy = f.extras.includes('hairy')
      const color = mix(f.base, INK, hairy ? 0.2 : 0.5)
      return legs.flatMap(([a, b, c]) => pair(trace(`M${a[0]} ${a[1]}L${b[0]} ${b[1]}L${c[0]} ${c[1]}`)))
        .map((s) => (hairy ? pen.thick(s, 3.2, color) : pen.stroke(s, 2, color)))
        .join('') +
        (hairy ? legs.flatMap(([, b]) => pair(circle(b[0], b[1], 1.6))).map((s) => pen.solid(s, f.accent, 1)).join('') : '')
    }
    case 'hairy':
      return Array.from({ length: 40 }, (_, i) => {
        const a = (i / 40) * Math.PI * 2
        return pen.stroke(trace(`M${50 + Math.cos(a) * 20} ${56 + Math.sin(a) * 20}L${50 + Math.cos(a + 0.06) * 25} ${56 + Math.sin(a + 0.06) * 25}`), 1, mix(f.base, INK, 0.3))
      }).join('')
    case 'bigwings': {
      const small = (s: Shape): Shape => ({ ...s, pts: s.pts.map(([x, y]): Pt => [50 + (x - 50) * 0.8, 56 + (y - 56) * 0.8]) })
      const edge = 'M9 20C1 22 3 40 14 52C8 60 16 70 20 77C18 88 31 91 39 83'
      const wing = trace(`M48 54C42 36 24 18 ${edge.slice(1)}C45 76 48 66 48 60Z`)
      const veins = ['M46 55Q30 42 14 27', 'M46 56Q28 52 10 42', 'M47 60Q34 70 25 82']
      const dots = [circle(7, 27, 0.9), circle(6, 35, 0.9), circle(8, 43, 0.9), circle(23, 85, 0.9), circle(30, 87.5, 0.9)]
      return pair(small(wing)).map((s) => pen.solid(s, f.accent)).join('') +
        veins.flatMap((d) => pair(small(trace(d)))).map((s) => pen.stroke(s, 1, f.base)).join('') +
        pair(small(trace(edge))).map((s) => pen.stroke(s, 3.5, f.base)).join('') +
        dots.map(small).flatMap(pair).map((s) => pen.fill(s, '#ffffff')).join('')
    }
    case 'claws': {
      const [cx, cy, r] = [22, 40, 7]
      const pincer: Shape = {
        pts: [
          [cx, cy + 1],
          ...Array.from({ length: 50 }, (_, i): Pt => {
            const a = ((-70 + (i / 49) * 310) * Math.PI) / 180
            return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]
          }),
        ],
        closed: true,
      }
      return pair(trace('M31 53Q24 53 22.5 46')).map((s) => pen.thick(s, 3, f.accent)).join('') + pair(pincer).map(solid).join('')
    }
    default:
      return ''
  }
}

function onTop(pen: Pen, f: Face, extra: Face['extras'][number]) {
  switch (extra) {
    case 'horns': {
      const edge = 'M36 38C29 35 25 28 27 17C31 25 37 30 45 32.5'
      return pair(trace(`${edge}Z`)).map((s) => pen.solid(s, BONE, 0)).join('') +
        pair(trace(edge)).map((s) => pen.stroke(s, 1.5)).join('')
    }
    case 'goathorns': {
      const edge = 'M40 35.5C39 26 34 18 25 12C35 15 43 23 47 33'
      const horn = mix(BONE, INK, 0.3)
      return pair(trace(`${edge}Z`)).map((s) => pen.solid(s, horn, 0)).join('') +
        pair(trace(edge)).map((s) => pen.stroke(s, 1.4)).join('') +
        ['M39.5 29.5L44.5 28', 'M37.5 24L41.5 22.5', 'M34.5 19.5L37.5 18'].flatMap((d) => pair(trace(d))).map((s) => pen.stroke(s, 0.8, mix(BONE, INK, 0.6))).join('')
    }
    case 'ramhorns':
      return pair(trace('M43 35C35 23 19 27 18 42C17 55 30 59 32 49')).map((s) => pen.thick(s, 6.5, BONE)).join('')
    case 'armor':
      return pen.solid(trace('M28 44Q29.5 31 50 31Q70.5 31 72 44Q50 38.5 28 44Z'), f.accent, 1.5) +
        ['M30.5 39Q50 33 69.5 39', 'M37 34Q50 31 63 34'].map((d) => pen.stroke(trace(d), 1, mix(f.accent, INK, 0.4))).join('')
    case 'wool': {
      const puffs: [number, number, number][] = [[36, 37, 5], [42, 31, 5.5], [50, 28.5, 6], [58, 31, 5.5], [64, 37, 5], [43, 38, 5.5], [50, 36.5, 6], [57, 38, 5.5]]
      return puffs.map(([x, y, r]) => pen.solid(circle(x, y, r), f.accent, 1.3)).join('')
    }
    case 'lure': {
      const glow = pen.outline ? '' : pen.fill(circle(69, 19, 7), '#f2e36b', ' opacity=".35"')
      return pen.stroke(trace('M50 34C49 21 58 11 68 15'), 1.8, mix(f.base, INK, 0.3)) + glow + pen.solid(circle(69, 19, 3.6), '#f2e36b', 1.3)
    }
    case 'brows': {
      const { top, eyeY, eyeX } = HEADS[f.head]
      const [x, y] = [50 - eyeX, eyeY - (top - 31)]
      return pair(trace(`M${x - 6.5} ${y - 4}Q${x - 1} ${y - 13} ${x + 6} ${y - 5}Q${x} ${y - 7} ${x - 6.5} ${y - 4}Z`)).map((s) => pen.solid(s, '#e0453a', 1.2)).join('')
    }
    case 'lyre': {
      const edge = 'M41.5 35C39 26 41 17 37.5 6C43 14 43.5 24 47.5 33'
      const horn = mix(f.base, INK, 0.65)
      return pair(trace(`${edge}Z`)).map((s) => pen.solid(s, horn, 0)).join('') +
        pair(trace(edge)).map((s) => pen.stroke(s, 1.3)).join('') +
        ['M41 29L45.5 28', 'M40.5 23L44 22', 'M40 17.5L42.5 16.5'].flatMap((d) => pair(trace(d))).map((s) => pen.stroke(s, 0.8, mix(f.base, '#ffffff', 0.3))).join('')
    }
    case 'ossicones':
      return pair(trace('M39.5 34L38.5 21L43 21L45 33Z')).map((s) => pen.solid(s, f.base, 1.4)).join('') +
        pair(circle(40.7, 20, 3.2)).map((s) => pen.solid(s, f.accent, 1.4)).join('')
    case 'palmate':
      return pair(trace('M41 34Q36 29 30 28C24 27 18 26 13 22L12 17L15.5 20.5L16 14L19.5 19.5L21.5 12.5L24.5 19L27.5 13L29.5 20.5Q34 23 43 31Z'))
        .map((s) => pen.solid(s, '#c9ad82', 1.3))
        .join('')
    case 'antlers':
      return ['M33 22L22 18', 'M31 16L35 7', 'M38 33L30 12']
        .flatMap((d) => pair(trace(d)))
        .map((s) => pen.thick(s, 3, '#8a6a4a'))
        .join('')
    case 'elbowed':
      return pair(trace('M45 36L42 19L30 13')).map((s) => pen.stroke(s, 1.6)).join('')
    case 'feathery': {
      const at = (t: number): Pt => lerp(lerp([45, 36], [37, 24], t), lerp([37, 24], [29, 12], t), t)
      const barbs = [0.3, 0.42, 0.54, 0.66, 0.78, 0.9].flatMap((t) => {
        const [[x, y], [nx, ny]] = [at(t), at(t + 0.08)]
        const [dx, dy] = [(nx - x) / dist([x, y], [nx, ny]), (ny - y) / dist([x, y], [nx, ny])]
        const len = 4.2 - 2.4 * t
        return [1, -1].map((side) => `M${x} ${y}L${x + (dx - side * dy) * len} ${y + (dy + side * dx) * len}`)
      })
      return [...pair(trace('M45 36Q37 24 29 12')).map((s) => pen.stroke(s, 1.3)),
        ...barbs.flatMap((d) => pair(trace(d))).map((s) => pen.stroke(s, 0.8))].join('')
    }
    case 'antennae': {
      const [d, tip]: [string, Pt] = f.head === 'smallbug' ? ['M47 33Q45 18 40 6', [40, 6]] : ['M44 36Q40 22 33 15', [33, 15]]
      return pair(trace(d)).map((s) => pen.stroke(s, 1.6)).join('') + pen.blot(tip[0], tip[1], 2.4) + pen.blot(100 - tip[0], tip[1], 2.4)
    }
    case 'horn':
    case 'tusk': {
      const half = (y: number) => (4 * (y - 12)) / 23
      const spiral = extra === 'tusk'
        ? [17, 22, 27, 32].map((y) => pen.stroke(trace(`M${50 - half(y + 1.4)} ${y + 1.4}Q50 ${y + 2.2} ${50 + half(y - 1.4)} ${y - 1.4}`), 0.8)).join('')
        : ''
      return pen.solid(trace('M46 35L50 12L54 35Q50 37.8 46 35Z'), BONE, 1.5) + spiral
    }
    case 'forelock':
      return ['M47 28Q40 36 42 45Q46 39 50 31Z', 'M48 27Q49 38 51 47Q54 38 53 27Z', 'M53 28Q60 35 59 43Q55 38 51 30Z']
        .map((d) => pen.solid(trace(d), dark(f.base) ? mix(f.base, '#ffffff', 0.3) : mix(f.base, INK, 0.5), 1.3))
        .join('')
    case 'gills':
      return pair(trace('M29 53Q33 59.5 29 66')).map((s) => pen.stroke(s, 1.3, mix(f.base, INK, 0.45))).join('')
    case 'gillslits':
      return [0, 4, 8].flatMap((dx) => pair(trace(`M${26 + dx} 56Q${27.5 + dx} 61 ${26 + dx} 66`))).map((s) => pen.stroke(s, 1.2, mix(f.base, INK, 0.5))).join('')
    case 'blowhole':
      return pen.stroke(trace('M47.5 37Q50 35.2 52.5 37'), 1.2)
    case 'ocelli':
      return [[50, 35, 1.6], [47, 39.5, 1.4], [53, 39.5, 1.4]].map(([x, y, r]) => pen.solid(circle(x, y, r), mix(f.base, '#ffffff', 0.6), 0.9)).join('')
    case 'spidereyes':
      return [[45, 42, 2.2], [37.5, 43.5, 1.6], [42, 37.5, 1.3]]
        .flatMap(([x, y, r]) => [x, 100 - x].map((cx) => pen.blot(cx, y, r) + pen.fill(circle(cx - r * 0.35, y - r * 0.35, r * 0.35), '#ffffff')))
        .join('')
    default:
      return ''
  }
}

function perch(head: Shape, deg: number): Pt {
  const [cx, cy] = head.pts.reduce(([x, y], p) => [x + p[0] / head.pts.length, y + p[1] / head.pts.length], [0, 0])
  const [dx, dy] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)]
  return head.pts.reduce((best, p) => ((p[0] - cx) * dx + (p[1] - cy) * dy > (best[0] - cx) * dx + (best[1] - cy) * dy ? p : best))
}

const place = (s: Shape, [x, y]: Pt, deg: number): Shape => {
  const [c, n] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)]
  return { ...s, pts: s.pts.map(([px, py]): Pt => [x + px * c - py * n, y + px * n + py * c]) }
}

export type Accessory = Exclude<(typeof ACCESSORIES)[number], '-'>

export type Look = { animal: string; hue: number | null; accessories: Accessory[] }

export function lookOf(id: string, layered = true, animals?: string[], groups?: string[]): Look {
  const words = id.toLowerCase().split('-')
  const word = words.at(-1) ?? ''
  const [mood, extra] = words.length >= 3 ? words : []
  const names = (animals ? animals.filter((a) => faces.has(a)) : [...faces.keys()]).filter((a) => !groups?.length || groups.includes(faces.get(a)!.group))
  const animal = names.includes(word) ? word : names[hash(word) % names.length]
  const picked = extra ? ACCESSORIES[hash(extra) % ACCESSORIES.length] : '-'
  const accessories: Accessory[] = picked === '-' ? [] : [picked]
  if (layered && picked === 'sad' && hash(extra + 'x') >>> 30 === 0) accessories.push('bandaid')
  if (picked === 'wink') accessories.push('tongue')
  return { animal, hue: mood ? hash(mood) % 360 : null, accessories }
}

function accessory(pen: Pen, kind: Accessory, head: Shape, top: number, eyeY: number, eyeX: number, mouthY: number) {
  switch (kind) {
    case 'blush': {
      const [x, y] = [50 - eyeX - 4, eyeY + 9]
      if (!pen.outline) {
        return pair(ellipse(x, y, 4.5, 2.6)).map((s) => pen.fill(pen.rough(s), '#ff7a90', ' opacity=".5"')).join('')
      }
      return [0, 1, 2].flatMap((k) => pair(trace(`M${x - 3.5 + k * 2.5} ${y + 1.8}L${x - 1.5 + k * 2.5} ${y - 1.8}`)))
        .map((s) => pen.stroke(s, 0.8))
        .join('')
    }
    case 'glasses':
      return pair(circle(50 - eyeX, eyeY, 7)).map((s) => pen.stroke(s, 1.4)).join('') +
        pen.stroke(trace(`M${57 - eyeX} ${eyeY}Q50 ${eyeY - 3} ${43 + eyeX} ${eyeY}`), 1.4)
    case 'bow': {
      const at = perch(head, -50)
      return ['M0 0L-9 -6L-9 6Z', 'M0 0L9 -6L9 6Z']
        .map((d) => pen.solid(place(trace(d), at, 40), '#e5484d', 1.3))
        .join('') + pen.solid(circle(at[0], at[1], 2.8), '#c9363b', 1.2)
    }
    case 'hat':
      return pen.solid(trace(`M50 ${top - 24}L40 ${top + 2}L60 ${top + 2}Z`), '#5b8def', 1.5) +
        [top - 15, top - 6].map((y) => {
          const w = (10 * (y - top + 24)) / 26 - 1
          return pen.stroke(trace(`M${50 - w} ${y}Q50 ${y + 1.5} ${50 + w} ${y}`), 2, '#f2c94a')
        }).join('') +
        pen.solid(circle(50, top - 25, 3.5), '#f2c94a', 1.2)
    case 'tongue': {
      const y = mouthY + 1.2
      return pen.solid(trace(`M47 ${y}L47 ${y + 3.3}Q47 ${y + 6.6} 50 ${y + 6.6}Q53 ${y + 6.6} 53 ${y + 3.3}L53 ${y}Q50 ${y - 1.4} 47 ${y}Z`), '#ef8a9a', 1.1) +
        pen.stroke(trace(`M50 ${y + 0.8}L50 ${y + 4.1}`), 0.8, '#c4596b')
    }
    case 'grin': {
      const y = mouthY + 0.4
      return pen.solid(trace(`M44 ${y}Q50 ${y + 1.8} 56 ${y}Q56 ${y + 5} 50 ${y + 5}Q44 ${y + 5} 44 ${y}Z`), '#fff', 1.1) +
        [47, 50, 53].map((x) => pen.stroke(trace(`M${x} ${y + 0.9}L${x} ${y + 4.8}`), 0.6)).join('')
    }
    case 'freckles': {
      const [x, y] = [50 - eyeX - 4, eyeY + 9]
      return [[-3, 0.8], [0, -1.4], [3, 0.8]].flatMap(([dx, dy]) => pair(circle(x + dx, y + dy, 1))).map((s) => pen.fill(s, INK, ' opacity=".55"')).join('')
    }
    case 'open': {
      const y = mouthY + 0.6
      return pen.solid(trace(`M45.5 ${y}Q50 ${y + 1.6} 54.5 ${y}Q54.5 ${y + 7} 50 ${y + 7}Q45.5 ${y + 7} 45.5 ${y}Z`), '#7a2a3a', 1.1) +
        pen.paint(ellipse(50, y + 5, 2.6, 1.5), '#ef8a9a')
    }
    case 'skeptical':
      return pen.stroke(trace(`M${44 - eyeX} ${eyeY - 7.5}L${56 - eyeX} ${eyeY - 7.5}`), 1.6) +
        pen.stroke(trace(`M${44 + eyeX} ${eyeY - 10}Q${50 + eyeX} ${eyeY - 14.5} ${56 + eyeX} ${eyeY - 10}`), 1.6)
    case 'mustache': {
      const y = mouthY - 3
      return pair(trace(`M50 ${y - 2}C47 ${y - 4.5} 43 ${y - 3} 40 ${y - 1.5}C37.5 ${y - 0.5} 35 ${y - 1} 34 ${y - 5}C30.5 ${y - 2} 30.5 ${y + 3.5} 35 ${y + 5}C39.5 ${y + 6.5} 46.5 ${y + 5} 50 ${y + 1.5}Z`))
        .map((s) => pen.fill(pen.rough(s), INK))
        .join('')
    }
    case 'bandaid': {
      const [x, y] = [50 + eyeX - 2, eyeY - 9]
      const box = (w: number, h: number) => {
        const [c, s] = [Math.cos(0.4), Math.sin(0.4)]
        const pt = (dx: number, dy: number) => `${x + dx * c - dy * s} ${y + dx * s + dy * c}`
        return trace(`M${pt(-w, -h)}L${pt(w, -h)}L${pt(w, h)}L${pt(-w, h)}Z`)
      }
      return pen.solid(box(7, 2.6), '#e8b98a', 1.1) + pen.paint(box(2.4, 2), '#f5dcc0')
    }
    case 'sunglasses':
      return pair(ellipse(50 - eyeX, eyeY, 7.5, 6)).map((s) => pen.fill(pen.rough(s), INK)).join('') +
        pen.stroke(trace(`M${57 - eyeX} ${eyeY - 1}Q50 ${eyeY - 4} ${43 + eyeX} ${eyeY - 1}`), 1.6) +
        pair(trace(`M${45 - eyeX} ${eyeY - 3}L${47 - eyeX} ${eyeY - 4.2}`)).map((s) => pen.stroke(s, 1.2, '#ffffff')).join('')
    case 'fedora': {
      const felt = '#4a4a52'
      return pen.solid(ellipse(50, top + 2, 21, 3.6), felt, 1.4) +
        pen.solid(trace(`M38.5 ${top + 1.5}Q37.5 ${top - 8} 41 ${top - 12.5}Q45.5 ${top - 10} 50 ${top - 12.5}Q54.5 ${top - 10} 59 ${top - 12.5}Q62.5 ${top - 8} 61.5 ${top + 1.5}Z`), felt, 1.4) +
        pen.paint(trace(`M38.6 ${top + 0.8}L61.4 ${top + 0.8}L61.1 ${top - 2.6}L38.9 ${top - 2.6}Z`), '#2a2a2e')
    }
    case 'cowboy': {
      const tan = '#c08a4a'
      return pen.solid(trace(`M40 ${top + 2}Q38.5 ${top - 8} 41.5 ${top - 12}Q46 ${top - 10} 50 ${top - 8.5}Q54 ${top - 10} 58.5 ${top - 12}Q61.5 ${top - 8} 60 ${top + 2}Z`), tan, 1.4) +
        pen.paint(trace(`M39.6 ${top + 0.5}L60.4 ${top + 0.5}L60.1 ${top - 2.6}L39.9 ${top - 2.6}Z`), '#6a4424') +
        pen.solid(trace(`M25 ${top - 3}Q29 ${top + 5.5} 50 ${top + 5.5}Q71 ${top + 5.5} 75 ${top - 3}Q69 ${top + 1.5} 50 ${top + 1.5}Q31 ${top + 1.5} 25 ${top - 3}Z`), tan, 1.4)
    }
    case 'bowtie': {
      const [x, chin] = perch(head, 90)
      const y = Math.max(chin, mouthY + 6.5)
      return [`M${x} ${y}L${x - 8.5} ${y - 4.5}Q${x - 10.5} ${y} ${x - 8.5} ${y + 4.5}Z`, `M${x} ${y}L${x + 8.5} ${y - 4.5}Q${x + 10.5} ${y} ${x + 8.5} ${y + 4.5}Z`]
        .map((d) => pen.solid(trace(d), '#2f3e6b', 1.3))
        .join('') + pen.solid(ellipse(x, y, 2.4, 2.8), '#24305a', 1.2)
    }
    case 'crown':
      return pen.solid(trace(`M38 ${top + 2}L37 ${top - 10}L43.5 ${top - 4}L50 ${top - 14}L56.5 ${top - 4}L63 ${top - 10}L62 ${top + 2}Q50 ${top + 5} 38 ${top + 2}Z`), '#f2c94a', 1.5) +
        [[37, top - 10], [50, top - 14], [63, top - 10]].map(([x, y]) => pen.solid(circle(x, y, 2), '#f2c94a', 1)).join('')
    case 'surprised':
      return pair(trace(`M${44 - eyeX} ${eyeY - 9}Q${50 - eyeX} ${eyeY - 13.5} ${56 - eyeX} ${eyeY - 9}`)).map((s) => pen.stroke(s, 1.6)).join('')
    case 'angry': {
      const brows = pair(trace(`M${45 - eyeX} ${eyeY - 9}L${54 - eyeX} ${eyeY - 5.5}`)).map((s) => pen.stroke(s, 2)).join('')
      const [x, y] = perch(head, -35)
      const mark = [[1, 1], [1, -1], [-1, 1], [-1, -1]]
        .map(([sx, sy]) => pen.stroke(trace(`M${x + 1.3 * sx} ${y + 5 * sy}Q${x + 1.3 * sx} ${y + 1.3 * sy} ${x + 5 * sx} ${y + 1.3 * sy}`), 1.7, '#e03a3a'))
        .join('')
      return brows + mark
    }
    case 'sad': {
      const [x, y] = [50 + eyeX + 1, eyeY + 7]
      return pair(trace(`M${45 - eyeX} ${eyeY - 6}L${54 - eyeX} ${eyeY - 9.5}`)).map((s) => pen.stroke(s, 1.6)).join('') +
        pen.solid(trace(`M${x} ${y - 3.5}Q${x + 2.6} ${y + 1} ${x} ${y + 2.6}Q${x - 2.6} ${y + 1} ${x} ${y - 3.5}Z`), '#7ec8f2', 1)
    }
    case 'flower': {
      const [x, y] = perch(head, -130)
      return Array.from({ length: 5 }, (_, i) => {
        const a = (i / 5) * Math.PI * 2
        return pen.solid(circle(x + Math.cos(a) * 3.8, y + Math.sin(a) * 3.8, 3.3), '#fff', 1)
      }).join('') + pen.solid(circle(x, y, 2.6), '#f2c94a', 1)
    }
    default:
      return ''
  }
}

export type Options = {
  outline?: boolean
  layered?: boolean
  look?: Look
  animals?: string[]
  groups?: string[]
  background?: boolean
  round?: boolean
  wobble?: boolean
  bold?: boolean
  backgroundColors?: string[]
  size?: number | string
}

export function critter(id: string, { outline = false, layered = true, animals, groups, look = lookOf(id, layered, animals, groups), background: colored = true, round = true, wobble = true, bold = false, backgroundColors, size }: Options = {}) {
  const face = faces.get(look.animal) ?? faces.get(lookOf(id).animal)!
  const soft = (color: string) => mix(color, '#cab6a4', 0.3)
  const f = bold ? { ...face, base: soft(face.base), accent: soft(face.accent) } : face
  const has = (k: Accessory) => look.accessories.includes(k) && (!MOUTHS.includes(k) || TONGUED.includes(f.snout))

  const background = !colored ? PAPER : backgroundColors ? backgroundColors[hash(id) % backgroundColors.length] : look.hue === null ? PAPER : `hsl(${look.hue} 55% 88%)`
  const pen = makePen(hash(id), outline, background, wobble, bold)
  const eye = (k: Face['extras'][number]) => f.extras.includes(k)
  const { top } = HEADS[f.head]
  const eyeX = eye('stalkeyes') ? STALK_EYE.x : HEADS[f.head].eyeX
  const eyeY = eye('stalkeyes') ? STALK_EYE.y : HEADS[f.head].eyeY - (eye('higheyes') ? 5 : 0)
  const head = HEADS[f.head].shape()
  const uid = `c${hash(id + JSON.stringify(look)).toString(36)}${outline ? 'o' : ''}${wobble ? '' : 's'}`
  const muzzle = mix(f.base, '#ffffff', 0.55)
  const [snoutSvg, mouthY] = snout(pen, f, muzzle, has('smirk'))
  const up = (s: Shape) => shift(s, top - 31)

  const slit = eye('sliteyes') || ((f.head === 'reptile' || f.head === 'croc') && !eye('shell')) || (f.kind === 'cat' && dark(f.base))
  const iris = slit ? '#e8d25a' : eye('bareyes') ? '#e0a83a' : eye('goldeyes') ? '#f2b632' : null
  const tiny = eye('tinyeyes')
  const eyeSize = eye('smalleyes') || eye('stalkeyes') || f.head === 'ray' || f.head === 'smallbug' ? 0.62 : eye('bigeyes') ? 1.3 : 1
  const behindEyes = f.pattern === 'face' ? f.accent : f.base
  const backing = outline || iris || tiny || f.pattern === 'toucan'
    ? null
    : ['mask', 'patches', 'splotches', 'eyestripe'].includes(f.pattern) || dark(behindEyes) || has('surprised') || eye('crosseyes')
    ? '#ffffff'
    : dim(behindEyes)
    ? mix(behindEyes, '#ffffff', 0.4)
    : null
  const eyeR = (iris ? 4.6 : backing ? (has('surprised') ? 5.6 : 5) : 3.8) * eyeSize
  const lid = (x: number, y: number) => {
    const r = eyeR + (iris || backing ? 0.3 : 0.8)
    const c = iris ? eyeR + 1.4 : r
    return pen.solid(trace(`M${x - c} ${y + 0.5}C${x - c} ${y - c * 1.35} ${x + c} ${y - c * 1.35} ${x + c} ${y + 0.5}Z`), behindEyes, 0) +
      pen.stroke(trace(`M${x - r + 0.6} ${y + 0.3}Q${x} ${y + 1.2} ${x + r - 0.6} ${y + 0.3}`), 1.6)
  }
  const pupil = (x: number, y: number, i: number) =>
    tiny
      ? pen.blot(x, y, 1.3, 1.1)
      : slit
      ? pen.fill(pen.rough(ellipse(x, y, 0.9 * eyeSize, 3.6 * eyeSize)), INK)
      : eye('bareyes')
      ? pen.fill(pen.rough(ellipse(x, y, 3.2 * eyeSize, 1.2 * eyeSize)), INK)
      : eye('goldeyes')
      ? pen.blot(x, y, 2.3 * eyeSize, 2.5 * eyeSize)
      : eye('crosseyes')
      ?
        pen.blot(x + (i ? -1.6 : 1.6), y + 0.5, 2.2, 2.4)
      : pen.blot(x, y, 3.6 * eyeSize, 4 * eyeSize)
  const eyeAt: Pt[] = eye('flateyes') ? [[50 + eyeX - 6, eyeY - 4], [50 + eyeX + 5, eyeY + 3]] : [[50 - eyeX, eyeY], [50 + eyeX, eyeY]]
  const eyes = eyeAt
    .map(([x, y], i) =>
      (backing ? pen.fill(pen.rough(circle(x, y, eyeR)), backing) : '') +
      (has('closed') || (has('wink') && i === 1)
        ? pen.stroke(trace(`M${x - 4} ${y}Q${x} ${y + 3.5} ${x + 4} ${y}`), 1.7)
        : has('hearteyes')
        ? pen.solid(trace(`M${x} ${y + 4}C${x - 7} ${y - 1} ${x - 3.5} ${y - 6.5} ${x} ${y - 2.5}C${x + 3.5} ${y - 6.5} ${x + 7} ${y - 1} ${x} ${y + 4}Z`), '#e0405a', 1.1)
        : (iris ? pen.solid(circle(x, y, eyeR), iris, 1.2) : '') +
          pupil(x, y, i) +
          (eye('bigeyes') ? pen.fill(circle(x - 1.5, y - 1.7, 1.2), '#ffffff') : '')) +
      (has('sleepy') && !tiny ? lid(x, y) : ''),
    )
    .join('')
  const lashes = eye('lashes')
    ? [205, 235, 265]
        .flatMap((deg) => {
          const [c, s] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)]
          return pair(trace(`M${50 - eyeX + c * (eyeR + 0.3)} ${eyeY + s * (eyeR + 0.3)}L${50 - eyeX + c * (eyeR + 3.2)} ${eyeY + s * (eyeR + 3.2)}`))
        })
        .map((s) => pen.stroke(s, 1.1))
        .join('')
    : ''
  const whiskers = f.whiskers
    ? [`M39 ${mouthY - 2}L25 ${mouthY - 5}`, `M39 ${mouthY}L25 ${mouthY + 2}`].flatMap((d) => pair(trace(d))).map((s) => pen.stroke(s, 0.8)).join('')
    : ''
  const floppy = f.ears === 'floppy'
    ? pair(up(ellipse(25, 50, 8, 16, 18))).map((s) => pen.solid(s, mix(f.base, INK, 0.25))).join('')
    : f.ears === 'drop'
    ? pair(up(trace('M37 34C30 31 22 33 19 39C16 47 17 58 22 63C26 66 29 60 30 54C31 47 34 41 40 37Z'))).map((s) => pen.solid(s, mix(f.base, INK, 0.3))).join('')
    : ''
  const unmeasured = (draw: () => string) => {
    const box = { ...pen.box }
    const svg = draw()
    Object.assign(pen.box, box)
    return svg
  }
  const body = [
    f.extras.map((e) => behind(pen, f, e, top)).join(''),
    pen.at(top - 31, () => ears(pen, f, muzzle)),
    pen.fill(pen.rough(head), outline ? background : f.base),
    `<g clip-path="url(#${uid}h)">${unmeasured(() => pattern(pen, f, eyeY, eyeX))}</g>`,
    pen.stroke(head, 2),
    floppy,
    has('bowtie') && f.snout !== 'tube' ? accessory(pen, 'bowtie', head, top, eyeY, eyeX, mouthY) : '',
    snoutSvg,
    teeth(pen, f, mouthY),
    whiskers,
    f.extras.includes('knobeyes') ? [50 - eyeX, 50 + eyeX].map((x) => pen.solid(circle(x, eyeY, 6.5), f.base)).join('') : '',
    f.extras.includes('bugeyes') ? [50 - eyeX, 50 + eyeX].map((x) => pen.solid(ellipse(x, eyeY - 1, 8, 9), mix(f.accent, '#ffffff', dark(f.accent) ? 0.5 : 0.25))).join('') : '',
    eyes,
    lashes,
    pen.at(top - 31, () => f.extras.map((e) => onTop(pen, f, e)).join('')),
    [...new Set(ACCESSORIES)]
      .filter((k): k is Accessory => k !== '-' && has(k))
      .map((k) => (k === 'blush' || k === 'freckles' || k === 'bandaid' ? accessory(pen, k, head, top, HEADS[f.head].eyeY, HEADS[f.head].eyeX, mouthY) : k !== 'bowtie' ? accessory(pen, k, head, f.head === 'star' && k === 'crown' ? top + 15 : f.head === 'star' && k === 'hat' ? top + 11 : top, eyeY, eyeX, mouthY) : f.snout === 'tube' ? accessory(pen, k, head, top, eyeY, eyeX, 0) : ''))
      .join(''),
  ].join('')

  const { x0, y0, x1, y1 } = pen.box
  const scale = Math.min(1, 88 / Math.max(x1 - x0, y1 - y0))
  const placed = `<g transform="translate(50 50) scale(${scale.toFixed(3)}) translate(-50 ${(-(y0 + y1) / 2).toFixed(1)})">`

  const sized = size === undefined ? '' : ` width="${size}" height="${size}"`
  const ground = round ? `<circle cx="50" cy="50" r="50" fill="${background}"/>` : `<rect width="100" height="100" fill="${background}"/>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"${sized}>` +
    `<defs><clipPath id="${uid}h"><path d="${toD(head)}"/></clipPath></defs>` +
    `${ground}${placed}${body}</g></svg>`
}
