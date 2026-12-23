/**
 * The site's one drawing: a key taken apart. The cap on top is the reader's look, the switch under
 * it is the package. `cap` puts another cap on; with `onLift` the cap can be dragged off and put
 * back, and `pressed` pushes it down. A page that lets the reader change the cap gives it its own
 * controls: the drawing is a picture to a screen reader.
 */
import { useRef, type CSSProperties, type PointerEvent } from 'react'
import '../lib/switch-drawing.css'

export const CAPS = [
  { id: 'bare', label: 'No cap', text: 'Nothing: the parts have no CSS' },
  { id: 'mono', label: 'Square', text: 'Your CSS, square' },
  { id: 'soft', label: 'Round', text: 'Your CSS, round' },
  { id: 'kit', label: 'Styled layer', text: 'The styled layer' },
] as const

export type CapId = (typeof CAPS)[number]['id']

/** A cap's corner on the outside and on its top, and its side, top and text colors. */
const LOOKS: Record<Exclude<CapId, 'bare'>, [number, number, string, string, string]> = {
  mono: [8, 4, '#9aa3b4', '#fff', '#17181c'],
  soft: [
    52,
    38,
    'color-mix(in srgb, var(--art-cap, var(--wall)) 68%, #17181c)',
    'var(--art-cap, var(--wall))',
    '#17181c',
  ],
  kit: [26, 18, '#0a0b0d', '#3a3e4a', '#fff'],
}

const SHADE = 'rgb(16 22 32 / 0.17)'

export interface SwitchDrawingProps {
  cap?: CapId
  /** 0 on the switch, 1 off it. */
  lift?: number
  pressed?: boolean
  onLift?: (lift: number) => void
  /** What the picture says to a screen reader. */
  label?: string
  /** The words on the cap, and on the body. */
  look?: string
  work?: string
  workLine?: string
  /** The words where the cap would be. */
  bare?: string
  className?: string
}

export function SwitchDrawing({
  cap = 'soft',
  lift = 0,
  pressed = false,
  onLift,
  label = 'A key taken apart: the cap on top is your look, the switch under it does the work',
  look = 'Your look',
  work = 'Our work',
  workLine = 'keys, focus, ARIA, state',
  bare = 'No cap yet',
  className,
}: SwitchDrawingProps) {
  const drag = useRef<{ y: number; lift: number; scale: number } | null>(null)
  const grab = onLift && {
    onPointerDown: (e: PointerEvent<SVGGElement>) => {
      const art = e.currentTarget.ownerSVGElement!
      drag.current = { y: e.clientY, lift, scale: art.viewBox.baseVal.height / art.clientHeight }
      e.currentTarget.setPointerCapture(e.pointerId)
    },
    onPointerMove: (e: PointerEvent<SVGGElement>) => {
      const from = drag.current
      if (!from) return
      const moved = ((from.y - e.clientY) * from.scale) / TRAVEL
      onLift(Math.min(1, Math.max(0, from.lift + moved)))
    },
    onPointerUp: () => {
      drag.current = null
      onLift(lift > 0.5 ? 1 : 0)
    },
    onPointerCancel: () => {
      drag.current = null
    },
  }
  return (
    <svg
      className={className ? `sw-art ${className}` : 'sw-art'}
      viewBox="0 0 520 640"
      role="img"
      aria-label={label}
      data-pressed={pressed || undefined}
      data-drag={onLift && ''}
      style={{ '--lift': cap === 'bare' ? 0.75 : lift } as CSSProperties}
    >
      <rect x="176" y="566" width="16" height="42" rx="4" fill="#a9b0be" />
      <rect x="328" y="566" width="16" height="42" rx="4" fill="#a9b0be" />
      <rect x="242" y="566" width="36" height="28" rx="6" className="sw-low" />
      <rect x="16" y="452" width="488" height="18" rx="4" fill="#8d95a5" />
      <rect x="430" y="452" width="74" height="18" rx="4" fill={SHADE} />
      <path d="M106 470h308l-16 90a14 14 0 0 1-14 12H136a14 14 0 0 1-14-12z" className="sw-low" />
      <path d="M372 470h42l-16 90a14 14 0 0 1-14 12h-28z" fill="rgb(255 255 255 / 0.1)" />
      <text x="140" y="514" fontSize="30" fontWeight="700" fill="#fff">
        {work}
      </text>
      <text x="140" y="545" fontSize="19" fontWeight="500" fill="#d4d9e3">
        {workLine}
      </text>
      <g className="sw-stem">
        <rect x="238" y="206" width="44" height="74" rx="6" />
        <rect x="268" y="206" width="14" height="74" rx="6" fill={SHADE} />
        <rect x="206" y="262" width="108" height="120" rx="12" />
        <path d="M292 262h10a12 12 0 0 1 12 12v96a12 12 0 0 1-12 12h-10z" fill={SHADE} />
      </g>
      <path d="M150 312a14 14 0 0 1 14-12h192a14 14 0 0 1 14 12l26 140H124z" fill="#dfe4ec" />
      <path d="M340 300h16a14 14 0 0 1 14 12l26 140h-34z" fill={SHADE} />
      <path d="M200 332h120v120H200z" fill="#aeb6c4" />
      <path d="M304 332h16v120h-16z" fill={SHADE} />
      <g className="sw-stem">
        <rect x="222" y="300" width="76" height="62" rx="8" className="sw-low-stem" />
      </g>
      <g className="sw-spring">
        {[0, 1, 2, 3, 4].map((i) => (
          <path
            key={i}
            d={`M226 ${372 + i * 17}l68 9.4`}
            stroke="#17181c"
            strokeWidth="8"
            strokeLinecap="round"
          />
        ))}
      </g>
      <path d="M150 452v-16h-20v16zM390 452v-16h-20v16z" fill="#8d95a5" />
      <g className="sw-cap" {...grab}>
        {cap === 'bare' ? (
          <>
            <rect
              x="74"
              y="4"
              width="372"
              height="232"
              rx="40"
              fill="none"
              stroke="currentColor"
              strokeWidth="5"
              strokeDasharray="16 14"
              opacity="0.6"
            />
            <text x="132" y="84" fontSize="34" fontWeight="700" fill="currentColor">
              {bare}
            </text>
          </>
        ) : (
          <Top look={LOOKS[cap]} text={look} />
        )}
      </g>
    </svg>
  )
}

/** How far a lifted cap goes, in the drawing's units: `sw-cap` in switch-drawing.css. */
const TRAVEL = 86

function Top({
  look: [outer, r, side, top, ink],
  text,
}: {
  look: (typeof LOOKS)['mono']
  text: string
}) {
  const edge = 416 - Math.max(r, 22)
  return (
    <>
      <rect x="70" y="0" width="380" height="240" rx={outer} fill={side} />
      <rect x="104" y="14" width="312" height="172" rx={r} fill={top} />
      <path
        d={`M${edge} 14H${416 - r}a${r} ${r} 0 0 1 ${r} ${r}V${186 - r}a${r} ${r} 0 0 1-${r} ${r}H${edge}z`}
        fill={SHADE}
      />
      <text x="132" y="84" fontSize="40" fontWeight="700" fill={ink}>
        {text}
      </text>
    </>
  )
}
