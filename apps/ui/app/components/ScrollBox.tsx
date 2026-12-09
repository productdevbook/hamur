/**
 * A box that scrolls sideways when its table is wider than the column (`.u-scroll`). While it
 * scrolls it is a named region with a Tab stop, so a keyboard can scroll it (axe's
 * scrollable-region-focusable); while everything fits it adds no Tab stop.
 */
import { useEffect, useRef, type ReactNode } from 'react'

export function ScrollBox({
  label,
  className = 'u-scroll u-box',
  children,
}: {
  label: string
  className?: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const box = ref.current
    if (!box) return
    const update = () => {
      if (box.scrollWidth > box.clientWidth) {
        box.tabIndex = 0
        box.setAttribute('role', 'region')
        box.setAttribute('aria-label', label)
      } else {
        box.removeAttribute('tabindex')
        box.removeAttribute('role')
        box.removeAttribute('aria-label')
      }
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(box)
    if (box.firstElementChild) observer.observe(box.firstElementChild)
    return () => observer.disconnect()
  }, [label])
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  )
}
