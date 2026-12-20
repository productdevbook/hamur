/** Snow behind the text of the bakery's pages in winter, and a pinch of flour where the reader clicks. */

interface Flake {
  x: number
  y: number
  r: number
  fall: number
  sway: number
  turn: number
}

interface Speck {
  x: number
  y: number
  vx: number
  vy: number
  r: number
  age: number
  life: number
  fill: string
}

const KEY = 'hamur-snow'
const FLOUR = ['#ffffff', '#fbf4e4', '#f4ead2', '#e9dbb9']

export const isWinter = (now = new Date()) => [11, 0, 1].includes(now.getMonth())

export const snowWanted = () => {
  try {
    return localStorage.getItem(KEY) !== 'off'
  } catch {
    return true
  }
}

export const keepSnow = (on: boolean) => {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off')
  } catch {}
}

export function startWinter(back: HTMLCanvasElement, front: HTMLCanvasElement) {
  const sky = back.getContext('2d')!
  const air = front.getContext('2d')!
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  let flakes: Flake[] = []
  let specks: Speck[] = []
  let snowing = false
  let width = 0
  let height = 0
  let frame = 0
  let last = 0

  const size = () => {
    const dots = Math.min(devicePixelRatio, 2)
    width = innerWidth
    height = innerHeight
    for (const pen of [sky, air]) {
      pen.canvas.width = width * dots
      pen.canvas.height = height * dots
      pen.setTransform(dots, 0, 0, dots, 0, 0)
      // The rim keeps white flakes in sight over the white and yellow parts of the page.
      pen.strokeStyle = 'rgb(88 124 164 / 0.35)'
      pen.fillStyle = '#ffffff'
    }
  }
  const flake = (y: number): Flake => {
    const r = 1.2 + Math.random() * 2.8
    return {
      x: Math.random() * width,
      y,
      r,
      fall: 14 + r * 13,
      sway: 6 + Math.random() * 16,
      turn: Math.random() * Math.PI * 2,
    }
  }
  const dot = (pen: CanvasRenderingContext2D, x: number, y: number, r: number) => {
    pen.beginPath()
    pen.arc(x, y, r, 0, Math.PI * 2)
    pen.fill()
    pen.stroke()
  }
  const draw = (now: number) => {
    frame = 0
    const step = Math.min((now - last) / 1000, 0.05)
    last = now
    sky.clearRect(0, 0, width, height)
    air.clearRect(0, 0, width, height)
    for (const f of flakes) {
      f.y += f.fall * step
      f.turn += step
      if (f.y > height + 6) Object.assign(f, flake(-6))
      dot(sky, f.x + Math.sin(f.turn) * f.sway, f.y, f.r)
    }
    specks = specks.filter((s) => (s.age += step) < s.life)
    for (const s of specks) {
      s.vx *= 1 - 2.2 * step
      s.vy += 620 * step
      s.x += s.vx * step
      s.y += s.vy * step
      air.globalAlpha = Math.min(1, (1 - s.age / s.life) * 1.6)
      air.fillStyle = s.fill
      dot(air, s.x, s.y, s.r)
    }
    air.globalAlpha = 1
    wake()
  }
  const wake = () => {
    if (frame || document.hidden || calm.matches || (!flakes.length && !specks.length)) return
    frame = requestAnimationFrame(draw)
  }
  const rouse = () => {
    if (!frame) last = performance.now()
    wake()
  }
  const fill = () => {
    flakes = snowing
      ? Array.from({ length: Math.min(90, Math.round(width / 16)) }, () => flake(Math.random() * height))
      : []
  }
  // A phone's address bar resizes the window on every turn of the scroll: the flakes stay.
  const resize = () => {
    const before = width
    size()
    if (width !== before) fill()
    rouse()
  }
  const sprinkle = (event: MouseEvent) => {
    if (event.detail === 0 || calm.matches) return
    for (let i = 0; i < 34; i++) {
      const turn = -Math.PI / 2 + (Math.random() - 0.5) * 2.6
      const push = 60 + Math.random() * 260
      specks.push({
        x: event.clientX,
        y: event.clientY,
        vx: Math.cos(turn) * push,
        vy: Math.sin(turn) * push,
        r: 0.8 + Math.random() * 2.8,
        age: 0,
        life: 0.7 + Math.random() * 0.7,
        fill: FLOUR[i % FLOUR.length],
      })
    }
    rouse()
  }

  size()
  addEventListener('resize', resize)
  addEventListener('click', sprinkle)
  document.addEventListener('visibilitychange', rouse)
  calm.addEventListener('change', rouse)
  return {
    snow(on: boolean) {
      snowing = on
      fill()
      if (!on) sky.clearRect(0, 0, width, height)
      rouse()
    },
    stop() {
      cancelAnimationFrame(frame)
      removeEventListener('resize', resize)
      removeEventListener('click', sprinkle)
      document.removeEventListener('visibilitychange', rouse)
      calm.removeEventListener('change', rouse)
    },
  }
}
