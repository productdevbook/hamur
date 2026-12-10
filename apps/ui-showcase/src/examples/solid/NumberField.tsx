import { createSignal } from 'solid-js'
import { NumberField } from '@hamur/ui-solid/number-field'
import { play } from '../play'

export default function NumberFieldExample() {
  const [quantity, setQuantity] = createSignal<number | null>(2)
  return (
    <div class="stack">
      <NumberField.Root
        class="stack"
        defaultValue={2}
        min={1}
        max={10}
        {...play('Root', { onValueChange: (value: number | null) => setQuantity(value) })}
      >
        <NumberField.ScrubArea class="scrub" {...play('ScrubArea')}>
          <span>Quantity</span>
          <NumberField.ScrubAreaCursor class="scrub-cursor" {...play('ScrubAreaCursor')}>
            ↔
          </NumberField.ScrubAreaCursor>
        </NumberField.ScrubArea>
        <NumberField.Group class="nf-group" {...play('Group')}>
          <NumberField.Decrement class="button" aria-label="Decrease" {...play('Decrement')}>
            −
          </NumberField.Decrement>
          <NumberField.Input class="input nf-input" aria-label="Quantity" {...play('Input')} />
          <NumberField.Increment class="button" aria-label="Increase" {...play('Increment')}>
            +
          </NumberField.Increment>
        </NumberField.Group>
      </NumberField.Root>
      <p class="muted">Quantity is {quantity() ?? 'empty'}</p>
      <NumberField.Root
        defaultValue={19.99}
        step={0.5}
        locale="en-US"
        format={{ style: 'currency', currency: 'USD' }}
        {...play('Root')}
      >
        <NumberField.Group class="nf-group" {...play('Group')}>
          <NumberField.Decrement class="button" aria-label="Lower the price" {...play('Decrement')}>
            −
          </NumberField.Decrement>
          <NumberField.Input class="input nf-input" aria-label="Price" {...play('Input')} />
          <NumberField.Increment class="button" aria-label="Raise the price" {...play('Increment')}>
            +
          </NumberField.Increment>
        </NumberField.Group>
      </NumberField.Root>
    </div>
  )
}
