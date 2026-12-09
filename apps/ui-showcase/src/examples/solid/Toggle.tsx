import { createSignal } from 'solid-js'
import { Toggle } from '@hamur/ui-solid/toggle'
import { play } from '../play'

export default function ToggleExample() {
  const [pressed, setPressed] = createSignal(false)
  return (
    <div class="stack">
      <div class="row">
        <Toggle
          class="toggle"
          aria-label="Bold"
          {...play('Toggle', { onPressedChange: (next: boolean) => setPressed(next) })}
        >
          Bold
        </Toggle>
        <Toggle class="toggle" aria-label="Italic" disabled {...play('Toggle')}>
          Italic
        </Toggle>
      </div>
      <p class="muted">Bold is {pressed() ? 'on' : 'off'}</p>
    </div>
  )
}
