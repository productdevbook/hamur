/**
 * The header's search button. ⌘K (Ctrl+K) opens the sheet, or closes it when open; the sheet's code
 * loads when the reader comes near it.
 */
import { lazy, Suspense, useEffect, useState } from 'react'
import type { DocPage } from '../lib/pages'
import { Cap } from './Cap'
import { Icon } from './icons'

const load = () => import('./SearchSheet')
const SearchSheet = lazy(load)

export function Search({
  current,
  fw,
  label,
}: {
  current: DocPage | null
  fw: string
  label: string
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
        aria-label={label}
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
      {used && (
        <Suspense>
          <SearchSheet current={current} fw={fw} label={label} open={open} onOpenChange={change} />
        </Suspense>
      )}
    </>
  )
}
