import { createSignal } from 'solid-js'
import { Toggle } from '@hamur/ui-solid/toggle'
import { play } from './_play'

export default function ToggleControlledExample() {
  const [muted, setMuted] = createSignal(false)
  return (
    <div class="stack">
      <div class="row">
        <Toggle
          class="toggle"
          pressed={muted()}
          {...play('Toggle', { onPressedChange: (next: boolean) => setMuted(next) })}
        >
          Mute
        </Toggle>
        <button class="button" type="button" onClick={() => setMuted(false)}>
          Unmute
        </button>
      </div>
      <p class="muted">Notifications are {muted() ? 'muted' : 'on'}</p>
    </div>
  )
}
