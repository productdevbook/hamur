/** The search while its sheet is on its way: the field is there at once and keeps what is typed. */
import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { search } from '../lib/shapes/search'
import { keepTyped } from '../lib/typed'
import { Cap } from './Cap'
import { Icon } from './icons'
import { Wait } from './Wait'

export function SearchWait({
  label,
  open,
  onOpenChange,
  children,
}: {
  label: string
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The sheet. */
  children: ReactNode
}) {
  const close = () => {
    keepTyped('')
    onOpenChange(false)
  }
  return (
    <Wait
      shape={search}
      fluid
      around={(late) =>
        open && (
          <Field label={label} onClose={close}>
            {late}
          </Field>
        )
      }
    >
      {children}
    </Wait>
  )
}

function Field({
  label,
  onClose,
  children,
}: {
  label: string
  onClose: () => void
  /** The rows. */
  children: ReactNode
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])
  return createPortal(
    <div className="down-sheet">
      <div className="ds-scrim" onClick={onClose} />
      <div className="ds ds-pick" role="dialog" aria-modal="true" aria-label={label}>
        <div className="ds-pick-search">
          <Icon name="search" />
          <input
            // oxlint-disable-next-line jsx-a11y/no-autofocus -- the reader asked for this field
            autoFocus
            type="text"
            aria-label={label}
            placeholder={label}
            autoComplete="off"
            onInput={(e) => keepTyped(e.currentTarget.value)}
          />
          <button type="button" className="ds-pick-close" aria-label="Close" onClick={onClose}>
            <Cap size={28}>Esc</Cap>
          </button>
        </div>
        <div className="ds-pick-list">{children}</div>
      </div>
    </div>,
    document.body,
  )
}
