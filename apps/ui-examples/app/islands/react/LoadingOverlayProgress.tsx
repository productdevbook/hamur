import { useEffect, useState } from 'react'
import { LoadingOverlay } from '@hamur/ui-react/loading-overlay'
import { Progress } from '@hamur/ui-react/progress'
import { play } from './_play'

export default function LoadingOverlayProgressExample() {
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(0)
  const [note, setNote] = useState('')

  useEffect(() => {
    if (!loading) return
    let next = 0
    const timer = setInterval(() => {
      next += 10
      setDone(next)
      if (next < 100) return
      setLoading(false)
      setNote('Imported 120 contacts.')
    }, 300)
    return () => clearInterval(timer)
  }, [loading])

  return (
    <div className="loading-overlay-demo">
      <LoadingOverlay.Root
        className="loading-overlay"
        loading={loading}
        labels={{ loading: 'Importing contacts' }}
        {...play('Root')}
      >
        <LoadingOverlay.Content className="loading-overlay-content" {...play('Content')}>
          <div className="loading-overlay-form">
            <p className="loading-overlay-note">contacts.csv holds 120 contacts.</p>
            <button
              type="button"
              className="button"
              onClick={() => {
                setDone(0)
                setNote('')
                setLoading(true)
              }}
            >
              Import contacts
            </button>
          </div>
        </LoadingOverlay.Content>
        <LoadingOverlay.Overlay className="loading-overlay-veil" {...play('Overlay')}>
          <Progress.Root className="loading-overlay-progress" value={done}>
            <Progress.Label>Importing</Progress.Label>
            <Progress.Track className="loading-overlay-track">
              <Progress.Indicator className="loading-overlay-fill" />
            </Progress.Track>
          </Progress.Root>
          <button
            type="button"
            className="button"
            onClick={() => {
              setLoading(false)
              setNote('Import cancelled.')
            }}
          >
            Cancel
          </button>
        </LoadingOverlay.Overlay>
      </LoadingOverlay.Root>
      <p className="loading-overlay-note">{note}</p>
    </div>
  )
}
