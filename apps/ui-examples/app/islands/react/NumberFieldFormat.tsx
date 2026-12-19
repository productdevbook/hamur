import * as React from 'react'
import { NumberField } from '@hamur/ui-react/number-field'
import { play } from './_play'

export default function NumberFieldFormatExample() {
  return (
    <div className="stack">
      <NumberField.Root
        className="field"
        defaultValue={21}
        min={-20}
        max={45}
        step={0.5}
        locale="en-US"
        format={{ style: 'unit', unit: 'celsius' }}
        {...play('Root')}
      >
        <span className="nf-label">Temperature</span>
        <NumberField.Group className="nf-group" {...play('Group')}>
          <NumberField.Decrement
            className="button"
            aria-label="Decrease temperature"
            {...play('Decrement')}
          >
            −
          </NumberField.Decrement>
          <NumberField.Input
            className="input nf-input"
            aria-label="Temperature"
            {...play('Input')}
          />
          <NumberField.Increment
            className="button"
            aria-label="Increase temperature"
            {...play('Increment')}
          >
            +
          </NumberField.Increment>
        </NumberField.Group>
      </NumberField.Root>
      <NumberField.Root
        className="field"
        defaultValue={0.15}
        min={0}
        max={1}
        step={0.01}
        locale="en-US"
        format={{ style: 'percent' }}
        {...play('Root')}
      >
        <span className="nf-label">Discount</span>
        <NumberField.Group className="nf-group" {...play('Group')}>
          <NumberField.Decrement
            className="button"
            aria-label="Decrease discount"
            {...play('Decrement')}
          >
            −
          </NumberField.Decrement>
          <NumberField.Input className="input nf-input" aria-label="Discount" {...play('Input')} />
          <NumberField.Increment
            className="button"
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
