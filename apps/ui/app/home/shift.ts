import { cutsPath, doughPath, LOAVES } from './loaf'

/** When the stations pan sideways; bakery.css has the same condition. Otherwise they stack. */
export const PAN =
  '(prefers-reduced-motion: no-preference) and (min-height: 640px) and (max-height: 1700px)'

const POSES = LOAVES.map(([w, h, fill, cuts]) => [doughPath(w, h), `#${fill}`, cutsPath(w, h), cuts])

/**
 * An inline script at the end of the shift: after a reload it shows the station and the loaf of the
 * restored scroll position from the first frame, until `startShift` takes over.
 */
export const EARLY_SHIFT = `((s,p)=>{
if(!matchMedia('${PAN}').matches)return
const q=k=>s.querySelector('[data-k="'+k+'"]'),t=q('track'),d=q('dough'),c=q('cuts'),n=t.children.length-1
const f=()=>{
if('live' in s.dataset)return removeEventListener('scroll',f)
const b=s.getBoundingClientRect(),a=Math.max(0,Math.min(1,-b.top/(b.height-innerHeight)))*n
const l=p[Math.min(p.length-1,Math.round(a))]
t.style.transform='translate3d('+-a*b.width+'px,0,0)'
d.setAttribute('d',l[0]);d.setAttribute('fill',l[1]);c.setAttribute('d',l[2]);c.setAttribute('opacity',l[3])
}
addEventListener('scroll',f,{passive:true})
})(document.currentScript.parentElement,${JSON.stringify(POSES)})`

const clamp = (x: number) => Math.max(0, Math.min(1, x))
const mix = (a: number, b: number, f: number) => a + (b - a) * f
const color = (a: string, b: string, f: number) =>
  `#${[0, 2, 4]
    .map((i) =>
      Math.round(mix(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), f))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`

/** Pans the stations with the scroll, and shapes and bakes the one loaf that stays in view. */
export function startShift(shift: HTMLElement): () => void {
  const part = (name: string) => shift.querySelector<HTMLElement>(`[data-k="${name}"]`)!
  const track = part('track')
  const loaf = part('loaf')
  const dough = part('dough')
  const cuts = part('cuts')
  const moving = new Map(
    [...track.querySelectorAll('[data-a]')].map((el) => [el.getAttribute('data-a')!, el]),
  )
  const last = track.children.length - 1
  const pan = window.matchMedia(PAN)
  let raf = 0
  let at = 0

  const set = (id: string, transform: string) => moving.get(id)?.setAttribute('transform', transform)

  const frame = (time: number) => {
    raf = 0
    if (!pan.matches) return
    const box = shift.getBoundingClientRect()
    at = clamp(-box.top / (box.height - window.innerHeight)) * last
    const dots = window.devicePixelRatio
    const left = Math.round(at * box.width * dots) / dots
    track.style.transform = `translate3d(${-left}px,0,0)`

    const end = LOAVES.length - 1
    const a = LOAVES[Math.min(end, Math.floor(at))]
    const b = LOAVES[Math.min(end, Math.floor(at) + 1)]
    const k = at - Math.floor(at)
    const hop = Math.sin(k * Math.PI) ** 2
    const breathe = 1 + Math.sin(time / 700) * 0.012
    const w = mix(a[0], b[0], k) / breathe
    const h = mix(a[1], b[1], k) * breathe
    dough.setAttribute('d', doughPath(w, h))
    dough.setAttribute('fill', color(a[2], b[2], k))
    cuts.setAttribute('d', cutsPath(w, h))
    cuts.setAttribute('opacity', String(mix(a[3], b[3], k)))
    loaf.setAttribute('transform', `translate(600 ${360 - hop * 5}) rotate(${(hop * -3).toFixed(2)})`)

    const near = (station: number) => Math.abs(at - station) < 1
    if (near(0)) set('dust', `translate(0 ${((time / 18) % 60).toFixed(1)})`)
    if (near(1)) {
      const done = (time / 1600) % 1
      set('hook', `translate(${(Math.sin(time / 180) * 22).toFixed(1)} 0)`)
      set('ticks', `translate(${(346 * (1 - done)).toFixed(1)} 0) scale(${done.toFixed(3)} 1)`)
    }
    if (near(4))
      for (const jar of [0, 1])
        set(`feed${jar}`, `translate(0 ${(Math.sin(time / 800 + jar) * 5 + 5).toFixed(1)})`)
    if (near(5)) {
      const tall = 0.96 + Math.sin(time / 130) * 0.02
      set('fire', `translate(0 ${(360 * (1 - tall)).toFixed(1)}) scale(1 ${tall.toFixed(3)})`)
    }
    if (near(8)) set('hand', `rotate(${((time / 40) % 360).toFixed(1)} 600 130)`)
    if (near(9)) set('bell', `rotate(${(Math.sin(time / 160) * 13).toFixed(1)} 600 50)`)
    if (near(10))
      for (const sign of [0, 1])
        set(
          `sign${sign}`,
          `rotate(${(Math.sin(time / 900 + sign) * 2).toFixed(2)} ${sign ? 770 : 430} 40)`,
        )
    if (near(11)) set('buy', `translate(0 ${(time / 1800) % 1 > 0.85 ? 5 : 0})`)
    if (box.top < window.innerHeight && box.bottom > 0) wake()
  }
  const wake = () => {
    if (!raf) raf = requestAnimationFrame(frame)
  }
  const measure = () => {
    if (!pan.matches) track.style.transform = ''
    wake()
  }
  const focusIn = (event: FocusEvent) => {
    const link = event.target as Element
    // A press focuses a link too, and a pan before the release would lose the click.
    const station = pan.matches && link.matches(':focus-visible') && link.closest('[data-st]')
    if (!station) return
    const index = [...track.children].indexOf(station)
    if (Math.abs(at - index) < 0.4) return
    const box = shift.getBoundingClientRect()
    window.scrollTo(
      0,
      window.scrollY + box.top + ((box.height - window.innerHeight) * index) / last,
    )
  }

  shift.dataset.live = ''
  window.addEventListener('scroll', wake, { passive: true })
  window.addEventListener('resize', measure)
  pan.addEventListener('change', measure)
  shift.addEventListener('focusin', focusIn)
  measure()
  return () => {
    window.removeEventListener('scroll', wake)
    window.removeEventListener('resize', measure)
    pan.removeEventListener('change', measure)
    shift.removeEventListener('focusin', focusIn)
    cancelAnimationFrame(raf)
  }
}
