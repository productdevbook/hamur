import { createSignal, onCleanup } from 'solid-js'
import { LoadingOverlay } from '@hamur/ui-solid/loading-overlay'
import { play } from './_play'

export default function LoadingOverlayExample() {
  const [loading, setLoading] = createSignal(false)
  const [note, setNote] = createSignal('')
  let timer: ReturnType<typeof setTimeout> | undefined
  onCleanup(() => clearTimeout(timer))

  const save = (event: SubmitEvent) => {
    event.preventDefault()
    setNote('')
    setLoading(true)
    timer = setTimeout(() => setLoading(false), 2000)
  }

  return (
    <div class="loading-overlay-demo">
      <LoadingOverlay.Root
        class="loading-overlay"
        loading={loading()}
        {...play('Root', {
          onBlockedChange: (blocked: boolean) => {
            if (!blocked) setNote('Address saved.')
          },
        })}
      >
        <LoadingOverlay.Content class="loading-overlay-content" {...play('Content')}>
          <form class="loading-overlay-form" aria-label="Delivery address" onSubmit={save}>
            <label class="loading-overlay-field">
              Name
              <input class="input" name="name" value="Ada Lovelace" />
            </label>
            <label class="loading-overlay-field">
              City
              <input class="input" name="city" value="London" />
            </label>
            <button type="submit" class="button">
              Save
            </button>
          </form>
        </LoadingOverlay.Content>
        <LoadingOverlay.Overlay class="loading-overlay-veil" {...play('Overlay')}>
          <span class="loading-overlay-spinner" aria-hidden="true" />
          Saving
        </LoadingOverlay.Overlay>
      </LoadingOverlay.Root>
      <p class="loading-overlay-note">{note()}</p>
    </div>
  )
}
