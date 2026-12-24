/**
 * The bar's search button. ⌘K (Ctrl+K) opens the sheet, or closes it when open; `load` brings the
 * sheet's code when the reader comes near it.
 */
import { useEffect, useState, type ReactNode } from 'react'
import { atFirstSign } from '../lib/first-sign'
import { Cap } from './Cap'
import { Icon } from './icons'

type Around = typeof import('./SearchWait').SearchWait

let loaded: Around | undefined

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
  // What stands for the sheet until it is here loads at the reader's first sign, or when they ask again.
  const [Wait, setWait] = useState<Around | undefined>(() => loaded)
  useEffect(() => {
    if (Wait) return
    const bring = () =>
      void import('./SearchWait').then(
        ({ SearchWait }) => setWait(() => (loaded = SearchWait)),
        () => setOpen(false),
      )
    if (open) bring()
    else return atFirstSign(bring)
  }, [Wait, open])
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
      {used && Wait && (
        <Wait label={label} open={open} onOpenChange={change}>
          {children(open, change)}
        </Wait>
      )}
    </>
  )
}
