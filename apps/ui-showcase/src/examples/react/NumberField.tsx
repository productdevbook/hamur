import * as React from 'react'
import { NumberField } from '@hamur/ui-react/number-field'
import { play } from '../play'

export default function NumberFieldExample() {
  const [quantity, setQuantity] = React.useState<number | null>(2)
  return (
    <div className="stack">
      <NumberField.Root
        className="stack"
        defaultValue={2}
        min={1}
        max={10}
        {...play('Root', { onValueChange: setQuantity })}
      >
        <NumberField.ScrubArea className="scrub" {...play('ScrubArea')}>
          <span>Quantity</span>
          <NumberField.ScrubAreaCursor className="scrub-cursor" {...play('ScrubAreaCursor')}>
            ↔
          </NumberField.ScrubAreaCursor>
        </NumberField.ScrubArea>
        <NumberField.Group className="nf-group" {...play('Group')}>
          <NumberField.Decrement className="button" aria-label="Decrease" {...play('Decrement')}>
            −
          </NumberField.Decrement>
          <NumberField.Input className="input nf-input" aria-label="Quantity" {...play('Input')} />
          <NumberField.Increment className="button" aria-label="Increase" {...play('Increment')}>
            +
          </NumberField.Increment>
        </NumberField.Group>
      </NumberField.Root>
      <p className="muted">Quantity is {quantity ?? 'empty'}</p>
      <NumberField.Root
        defaultValue={19.99}
        step={0.5}
        locale="en-US"
        format={{ style: 'currency', currency: 'USD' }}
        {...play('Root')}
      >
        <NumberField.Group className="nf-group" {...play('Group')}>
          <NumberField.Decrement
            className="button"
            aria-label="Lower the price"
            {...play('Decrement')}
          >
            −
          </NumberField.Decrement>
          <NumberField.Input className="input nf-input" aria-label="Price" {...play('Input')} />
          <NumberField.Increment
            className="button"
            aria-label="Raise the price"
            {...play('Increment')}
          >
            +
          </NumberField.Increment>
        </NumberField.Group>
      </NumberField.Root>
    </div>
  )
}
