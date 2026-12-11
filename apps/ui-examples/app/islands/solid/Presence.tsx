import { createSignal } from 'solid-js'
import { Presence } from '@hamur/ui-solid/presence'
import { play } from './_play'

export default function PresenceExample() {
  const [present, setPresent] = createSignal(false)
  return (
    <div class="stack">
      <div class="actions">
        <button
          class="button"
          type="button"
          aria-expanded={present() ? 'true' : 'false'}
          onClick={() => setPresent((value) => !value)}
        >
          {present() ? 'Hide panel' : 'Show panel'}
        </button>
      </div>
      <Presence class="presence-panel" present={present()} {...play('Presence')}>
        <p>Your changes are saved as a draft.</p>
      </Presence>
    </div>
  )
}
