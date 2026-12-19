import { NumberField } from '@hamur/ui-solid/number-field'
import { play } from './_play'

export default function NumberFieldFormatExample() {
  return (
    <div class="stack">
      <NumberField.Root
        class="field"
        defaultValue={21}
        min={-20}
        max={45}
        step={0.5}
        locale="en-US"
        format={{ style: 'unit', unit: 'celsius' }}
        {...play('Root')}
      >
        <span class="nf-label">Temperature</span>
        <NumberField.Group class="nf-group" {...play('Group')}>
          <NumberField.Decrement
            class="button"
            aria-label="Decrease temperature"
            {...play('Decrement')}
          >
            −
          </NumberField.Decrement>
          <NumberField.Input class="input nf-input" aria-label="Temperature" {...play('Input')} />
          <NumberField.Increment
            class="button"
            aria-label="Increase temperature"
            {...play('Increment')}
          >
            +
          </NumberField.Increment>
        </NumberField.Group>
      </NumberField.Root>
      <NumberField.Root
        class="field"
        defaultValue={0.15}
        min={0}
        max={1}
        step={0.01}
        locale="en-US"
        format={{ style: 'percent' }}
        {...play('Root')}
      >
        <span class="nf-label">Discount</span>
        <NumberField.Group class="nf-group" {...play('Group')}>
          <NumberField.Decrement
            class="button"
            aria-label="Decrease discount"
            {...play('Decrement')}
          >
            −
          </NumberField.Decrement>
          <NumberField.Input class="input nf-input" aria-label="Discount" {...play('Input')} />
          <NumberField.Increment
            class="button"
            aria-label="Increase discount"
            {...play('Increment')}
          >
            +
          </NumberField.Increment>
        </NumberField.Group>
      </NumberField.Root>
    </div>
  )
}
