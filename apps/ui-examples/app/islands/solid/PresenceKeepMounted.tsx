import { createSignal } from 'solid-js'
import { Presence } from '@hamur/ui-solid/presence'
import { play } from './_play'

export default function PresenceKeepMountedExample() {
  const [present, setPresent] = createSignal(false)
  const [status, setStatus] = createSignal('No change yet')
  return (
    <div class="stack">
      <div class="actions">
        <button class="button" type="button" onClick={() => setPresent((value) => !value)}>
          {present() ? 'Hide panel' : 'Show panel'}
        </button>
      </div>
      <Presence
        class="presence-panel"
        present={present()}
        keepMounted
        {...play('Presence', {
          onPresentChangeComplete: (next: boolean) =>
            setStatus(next ? 'Shown, animation finished' : 'Hidden, animation finished'),
        })}
      >
        <p>Your changes are saved as a draft.</p>
      </Presence>
      <p class="muted">{status()}</p>
    </div>
  )
}
