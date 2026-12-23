/** A part's own shape while the part is on its way: its keys pressed in, its text as flat lines (`lib/wait.css`). */
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { fitting, readShape } from '../lib/shape'

/** A part's shape, or its shapes widest first, of which the one that fits shows. */
export type Shapes = string | readonly string[]

export function Down({
  shape,
  fluid,
  gone,
  children,
}: {
  shape: Shapes
  /** Takes the width there is, for a part that does so too. */
  fluid?: boolean
  /** The part did not come. */
  gone?: boolean
  /** What is said over it. */
  children?: ReactNode
}) {
  const box = useRef<HTMLSpanElement>(null)
  const list = typeof shape === 'string' ? [shape] : shape
  const [room, setRoom] = useState<number>()
  useLayoutEffect(() => {
    if (list.length < 2) return
    const parent = box.current!.parentElement!
    const { paddingLeft, paddingRight } = getComputedStyle(parent)
    setRoom(parent.clientWidth - Number.parseFloat(paddingLeft) - Number.parseFloat(paddingRight))
  }, [list.length])
  // The server does not know the window: it writes both, and the stylesheet shows one.
  const shown = room === undefined ? list.map(readShape) : [readShape(fitting(list, room))]
  return shown.map(({ width, height, parts }, i) => (
    <span
      key={i}
      ref={i ? undefined : box}
      className="down"
      data-for={shown.length > 1 ? (i ? 'narrow' : 'wide') : undefined}
      data-gone={gone ? '' : undefined}
      aria-busy={!gone}
      style={{ width: fluid ? '100%' : width, height }}
    >
      {parts.map(({ kind, cells, ...at }, n) => (
        <i
          key={n}
          className={kind}
          style={
            {
              ...at,
              ...(fluid && { left: share(at.left, width) }),
              ...(fluid && kind === 'rail' && { width: share(at.width, width) }),
              ...(cells && { '--columns': cells.columns, '--gap': `${cells.gap}px` }),
            } as CSSProperties
          }
        >
          {cells && Array.from({ length: cells.count }, (_, cell) => <i key={cell} />)}
        </i>
      ))}
      {children}
    </span>
  ))
}

const share = (part: number, whole: number) => `${Math.round((part / whole) * 1000) / 10}%`
