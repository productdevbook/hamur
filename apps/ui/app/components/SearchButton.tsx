/**
 * The bar's search button. ⌘K (Ctrl+K) opens the sheet, or closes it when open; `load` brings the
 * sheet's code when the reader comes near it.
 */
import { Suspense, useEffect, useState, type ReactNode } from 'react'
import { Cap } from './Cap'
import { Icon } from './icons'

export function SearchButton({
  label,
  load,
  children,
}: {
  label: string
  load: () => Promise<unknown>
  /** The sheet. */
  children: (open: boolean, onOpenChange: (open: boolean) => void) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  // The sheet stays mounted once opened, so its exit runs and focus goes back to the button.
  const [used, setUsed] = useState(false)
  const change = (next: boolean) => {
    if (next) setUsed(true)
    setOpen(next)
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'k') return
      e.preventDefault()
      setUsed(true)
      setOpen((now) => !now)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])
  return (
    <>
      <button
        type="button"
        className="ds-search"
        data-picker=""
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-keyshortcuts="Meta+K Control+K"
        onClick={() => change(true)}
        onPointerEnter={() => void load()}
        onFocus={() => void load()}
      >
        <Icon name="search" />
        <span>{label}</span>
        <Cap size={28} aria-hidden="true">
          ⌘K
        </Cap>
      </button>
      {used && <Suspense>{children(open, change)}</Suspense>}
    </>
  )
}
