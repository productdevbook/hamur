import * as React from 'react'
import { NumberField } from '@hamur/ui-react/number-field'
import { play } from './_play'

export default function NumberFieldStepsExample() {
  const [volume, setVolume] = React.useState<number | null>(40)
  return (
    <div className="stack">
      <NumberField.Root
        className="field"
        defaultValue={40}
        min={0}
        max={100}
        step={5}
        smallStep={1}
        largeStep={25}
        locale="en-US"
        snapOnStep
        {...play('Root', { onValueChange: setVolume })}
      >
        <span className="nf-label">Volume</span>
        <NumberField.Group className="nf-group" {...play('Group')}>
          <NumberField.Decrement
            className="button"
            aria-label="Decrease volume"
            {...play('Decrement')}
          >
            −
          </NumberField.Decrement>
          <NumberField.Input className="input nf-input" aria-label="Volume" {...play('Input')} />
          <NumberField.Increment
            className="button"
            aria-label="Increase volume"
            {...play('Increment')}
          >
            +
          </NumberField.Increment>
        </NumberField.Group>
      </NumberField.Root>
      <p className="muted">
        Arrows step by 5, Alt by 1 and Shift by 25. Each step lands on a multiple of its own size.
      </p>
      <p className="muted">Volume is {volume ?? 'empty'}</p>
    </div>
  )
}
