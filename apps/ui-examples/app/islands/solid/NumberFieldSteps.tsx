import { createSignal } from 'solid-js'
import { NumberField } from '@hamur/ui-solid/number-field'
import { play } from './_play'

export default function NumberFieldStepsExample() {
  const [volume, setVolume] = createSignal<number | null>(40)
  return (
    <div class="stack">
      <NumberField.Root
        class="field"
        defaultValue={40}
        min={0}
        max={100}
        step={5}
        smallStep={1}
        largeStep={25}
        locale="en-US"
        snapOnStep
        {...play('Root', { onValueChange: (value: number | null) => setVolume(value) })}
      >
        <span class="nf-label">Volume</span>
        <NumberField.Group class="nf-group" {...play('Group')}>
          <NumberField.Decrement class="button" aria-label="Decrease volume" {...play('Decrement')}>
            −
          </NumberField.Decrement>
          <NumberField.Input class="input nf-input" aria-label="Volume" {...play('Input')} />
          <NumberField.Increment class="button" aria-label="Increase volume" {...play('Increment')}>
            +
          </NumberField.Increment>
        </NumberField.Group>
      </NumberField.Root>
      <p class="muted">
        Arrows step by 5, Alt by 1 and Shift by 25. Each step lands on a multiple of its own size.
      </p>
      <p class="muted">Volume is {volume() ?? 'empty'}</p>
    </div>
  )
}
