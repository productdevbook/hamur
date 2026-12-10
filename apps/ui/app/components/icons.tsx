/**
 * The site's icons, drawn soft (owner, 2026-11-05: "cute icons"): thick round strokes, round
 * joins, and a light fill of the current color on the shape's body, so each one reads as a small
 * object rather than a wireframe. `data-i` names the kind.
 */
import type { ReactNode } from 'react'

type IconName = 'chevron' | 'search' | 'check' | 'alert'

/** The light fill under a shape. */
const SOFT = { fill: 'currentColor', fillOpacity: 0.16, stroke: 'none' } as const

const DRAWINGS: Record<IconName, ReactNode> = {
  chevron: <path d="M7 10l5 5 5-5" />,
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" {...SOFT} />
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M8 9.2a2.8 2.8 0 0 1 2.2-2" strokeWidth="1.8" />
      <path d="M15.6 15.6l4 4" strokeWidth="2.8" />
    </>
  ),
  check: <path d="M5.5 12.5l4 4 9-9.5" />,
  alert: (
    <>
      <circle cx="12" cy="12" r="9" {...SOFT} fillOpacity={0.2} />
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5v5.5" strokeWidth="2.6" />
      <circle cx="12" cy="16.6" r="1.4" fill="currentColor" stroke="none" />
    </>
  ),
}

export function Icon({
  name,
  size = 14,
  className,
}: {
  name: IconName
  size?: number | string
  className?: string
}) {
  return (
    <svg
      data-i={name}
      className={className}
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {DRAWINGS[name]}
    </svg>
  )
}
