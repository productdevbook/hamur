import { createSignal, Show } from 'solid-js'
import { Toggle } from '@hamur/ui-solid/toggle'
import { play } from './_play'

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export default function ToggleActionExample() {
  const [status, setStatus] = createSignal(
    'Every second save fails, so you can see the toggle go back.',
  )
  const [error, setError] = createSignal('')
  let saves = 0
  const started = () => {
    setError('')
    setStatus('Saving…')
  }
  const save = async () => {
    saves += 1
    const fails = saves % 2 === 0
    await wait(700)
    if (fails) throw new Error('offline')
    setStatus('Saved')
  }
  const failed = () => {
    setStatus('Not saved')
    setError('Could not save. The toggle is back to its last saved state.')
  }
  return (
    <div class="stack">
      <Toggle
        class="toggle"
        pressedChangeAction={save}
        onActionError={failed}
        {...play('Toggle', { onPressedChange: started })}
      >
        Follow
      </Toggle>
      <p class="muted" role="status">
        {status()}
      </p>
      <Show when={error()}>
        <p class="error" role="alert">
          {error()}
        </p>
      </Show>
    </div>
  )
}
