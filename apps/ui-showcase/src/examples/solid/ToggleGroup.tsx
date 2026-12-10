import { createSignal } from 'solid-js'
import { Toggle } from '@hamur/ui-solid/toggle'
import { ToggleGroup } from '@hamur/ui-solid/toggle-group'
import { play } from '../play'

export default function ToggleGroupExample() {
  const [align, setAlign] = createSignal<string[]>(['left'])
  const [styles, setStyles] = createSignal<string[]>([])
  return (
    <div class="stack">
      <ToggleGroup
        class="toggle-group"
        value={align()}
        aria-label="Alignment"
        {...play('ToggleGroup', { onValueChange: (value: string[]) => setAlign(value) })}
      >
        <Toggle class="toggle" value="left">
          Left
        </Toggle>
        <Toggle class="toggle" value="center">
          Center
        </Toggle>
        <Toggle class="toggle" value="right">
          Right
        </Toggle>
      </ToggleGroup>
      <ToggleGroup
        class="toggle-group"
        multiple
        aria-label="Text style"
        {...play('ToggleGroup', { onValueChange: (value: string[]) => setStyles(value) })}
      >
        <Toggle class="toggle" value="bold">
          Bold
        </Toggle>
        <Toggle class="toggle" value="italic">
          Italic
        </Toggle>
        <Toggle class="toggle" value="underline" disabled>
          Underline
        </Toggle>
      </ToggleGroup>
      <p class="muted">
        Align: {align().join(', ') || 'none'}. Styles: {styles().join(', ') || 'none'}
      </p>
    </div>
  )
}
