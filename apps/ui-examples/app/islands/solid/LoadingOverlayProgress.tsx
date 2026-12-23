import { createSignal, onCleanup } from 'solid-js'
import { LoadingOverlay } from '@hamur/ui-solid/loading-overlay'
import { Progress } from '@hamur/ui-solid/progress'
import { play } from './_play'

export default function LoadingOverlayProgressExample() {
  const [loading, setLoading] = createSignal(false)
  const [done, setDone] = createSignal(0)
  const [note, setNote] = createSignal('')
  let timer: ReturnType<typeof setInterval> | undefined
  onCleanup(() => clearInterval(timer))

  const finish = (text: string) => {
    clearInterval(timer)
    setLoading(false)
    setNote(text)
  }

  const start = () => {
    let next = 0
    setDone(0)
    setNote('')
    setLoading(true)
    timer = setInterval(() => {
      next += 10
      setDone(next)
      if (next >= 100) finish('Imported 120 contacts.')
    }, 300)
  }

  return (
    <div class="loading-overlay-demo">
      <LoadingOverlay.Root
        class="loading-overlay"
        loading={loading()}
        labels={{ loading: 'Importing contacts' }}
        {...play('Root')}
      >
        <LoadingOverlay.Content class="loading-overlay-content" {...play('Content')}>
          <div class="loading-overlay-form">
            <p class="loading-overlay-note">contacts.csv holds 120 contacts.</p>
            <button
              type="button"
              class="button"
              onClick={start}
            >
              Import contacts
            </button>
          </div>
        </LoadingOverlay.Content>
        <LoadingOverlay.Overlay class="loading-overlay-veil" {...play('Overlay')}>
          <Progress.Root class="loading-overlay-progress" value={done()}>
            <Progress.Label>Importing</Progress.Label>
            <Progress.Track class="loading-overlay-track">
              <Progress.Indicator class="loading-overlay-fill" />
            </Progress.Track>
          </Progress.Root>
          <button
            type="button"
            class="button"
            onClick={() => finish('Import cancelled.')}
          >
            Cancel
          </button>
        </LoadingOverlay.Overlay>
      </LoadingOverlay.Root>
      <p class="loading-overlay-note">{note()}</p>
    </div>
  )
}
