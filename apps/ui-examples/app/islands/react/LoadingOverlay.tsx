import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { LoadingOverlay } from '@hamur/ui-react/loading-overlay'
import { play } from './_play'

export default function LoadingOverlayExample() {
  const [loading, setLoading] = useState(false)
  const [note, setNote] = useState('')

  useEffect(() => {
    if (!loading) return
    const timer = setTimeout(() => setLoading(false), 2000)
    return () => clearTimeout(timer)
  }, [loading])

  const save = (event: FormEvent) => {
    event.preventDefault()
    setNote('')
    setLoading(true)
  }

  return (
    <div className="loading-overlay-demo">
      <LoadingOverlay.Root
        className="loading-overlay"
        loading={loading}
        {...play('Root', {
          onBlockedChange: (blocked: boolean) => {
            if (!blocked) setNote('Address saved.')
          },
        })}
      >
        <LoadingOverlay.Content className="loading-overlay-content" {...play('Content')}>
          <form className="loading-overlay-form" aria-label="Delivery address" onSubmit={save}>
            <label className="loading-overlay-field">
              Name
              <input className="input" name="name" defaultValue="Ada Lovelace" />
            </label>
            <label className="loading-overlay-field">
              City
              <input className="input" name="city" defaultValue="London" />
            </label>
            <button type="submit" className="button">
              Save
            </button>
          </form>
        </LoadingOverlay.Content>
        <LoadingOverlay.Overlay className="loading-overlay-veil" {...play('Overlay')}>
          <span className="loading-overlay-spinner" aria-hidden="true" />
          Saving
        </LoadingOverlay.Overlay>
      </LoadingOverlay.Root>
      <p className="loading-overlay-note">{note}</p>
    </div>
  )
}
