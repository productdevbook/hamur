/** The snow over the page: the reader turns it on in the footer, and it stays on until they stop it. */

interface Flake {
  x: number
  y: number
  r: number
  fall: number
  sway: number
  turn: number
}

const KEY = 'hamur-snow'

export const snowWanted = () => {
  try {
    return localStorage.getItem(KEY) === 'on'
  } catch {
    return false
  }
}

export const keepSnow = (on: boolean) => {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off')
  } catch {
    // It still snows on this page.
  }
}

/** Draws the snow on `canvas`; the call it returns ends it. With reduced motion nothing falls. */
export function startSnow(canvas: HTMLCanvasElement) {
  const pen = canvas.getContext('2d')
  if (!pen) return () => {}
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  let flakes: Flake[] = []
  let width = 0
  let height = 0
  let frame = 0
  let last = 0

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
  const draw = (now: number) => {
    const step = Math.min((now - last) / 1000, 0.05)
    last = now
    pen.clearRect(0, 0, width, height)
    for (const f of flakes) {
      f.y += f.fall * step
      f.turn += step
      if (f.y > height + 6) Object.assign(f, flake(-6))
      pen.beginPath()
      pen.arc(f.x + Math.sin(f.turn) * f.sway, f.y, f.r, 0, Math.PI * 2)
      pen.fill()
      pen.stroke()
    }
    frame = requestAnimationFrame(draw)
  }
  const wake = () => {
    cancelAnimationFrame(frame)
    if (document.hidden || calm.matches) return pen.clearRect(0, 0, width, height)
    last = performance.now()
    frame = requestAnimationFrame(draw)
  }
  // A phone's address bar resizes the window on every turn of the scroll: the flakes stay.
  const resize = () => {
    const before = width
    const dots = Math.min(devicePixelRatio, 2)
    width = innerWidth
    height = innerHeight
    canvas.width = width * dots
    canvas.height = height * dots
    pen.setTransform(dots, 0, 0, dots, 0, 0)
    // The rim keeps white flakes in sight over white.
    pen.strokeStyle = 'rgb(70 84 110 / 0.4)'
    pen.fillStyle = '#ffffff'
    if (width !== before) {
      const count = Math.min(90, Math.round(width / 16))
      flakes = Array.from({ length: count }, () => flake(Math.random() * height))
    }
  }
  const stop = new AbortController()
  const { signal } = stop
  addEventListener('resize', resize, { signal })
  document.addEventListener('visibilitychange', wake, { signal })
  calm.addEventListener('change', wake, { signal })
  resize()
  wake()
  return () => {
    stop.abort()
    cancelAnimationFrame(frame)
  }
}
