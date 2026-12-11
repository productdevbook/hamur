import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { MaskedInput } from '@hamur/ui-react/masked-input'
import { play } from './_play'

const mask = '(999) 999-9999'

export default function MaskedInputControlledExample() {
  const [value, setValue] = React.useState('212555')
  const [change, setChange] = React.useState('none yet')
  return (
    <div className="stack">
      <Field.Root name="phone" className="field">
        <Field.Label>Phone number</Field.Label>
        <MaskedInput.Root
          className="masked-input"
          mask={mask}
          value={value}
          {...play('Root', {
            onValueChange: (next: string, details: { reason: string; complete: boolean }) => {
              setValue(next)
              setChange(`${details.reason}, ${details.complete ? 'complete' : 'incomplete'}`)
            },
          })}
        >
          <MaskedInput.Input
            className="input masked-input-input"
            autoComplete="tel-national"
            {...play('Input')}
          />
          <MaskedInput.Guide className="masked-input-guide" {...play('Guide')} />
        </MaskedInput.Root>
        <Field.Description className="muted">10 digits, area code first.</Field.Description>
      </Field.Root>
      <div className="row">
        <button className="button" type="button" onClick={() => setValue('2125550123')}>
          Fill
        </button>
        <button className="button" type="button" onClick={() => setValue('')}>
          Clear
        </button>
      </div>
      <p className="muted masked-input-raw">Raw: {value || '(empty)'}</p>
      <p className="muted masked-input-formatted">
        Formatted: {MaskedInput.format(value, mask) || '(empty)'}
      </p>
      <p className="muted masked-input-change">Last change: {change}</p>
    </div>
  )
}
