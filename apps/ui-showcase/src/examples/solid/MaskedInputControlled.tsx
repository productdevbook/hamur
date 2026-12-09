import { createSignal } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { MaskedInput } from '@hamur/ui-solid/masked-input'
import { play } from '../play'

const mask = '(999) 999-9999'

export default function MaskedInputControlledExample() {
  const [value, setValue] = createSignal('212555')
  const [change, setChange] = createSignal('none yet')
  return (
    <div class="stack">
      <Field.Root name="phone" class="field">
        <Field.Label>Phone number</Field.Label>
        <MaskedInput.Root
          class="masked-input"
          mask={mask}
          value={value()}
          {...play('Root', {
            onValueChange: (next: string, details: { reason: string; complete: boolean }) => {
              setValue(next)
              setChange(`${details.reason}, ${details.complete ? 'complete' : 'incomplete'}`)
            },
          })}
        >
          <MaskedInput.Input
            class="input masked-input-input"
            autocomplete="tel-national"
            {...play('Input')}
          />
          <MaskedInput.Guide class="masked-input-guide" {...play('Guide')} />
        </MaskedInput.Root>
        <Field.Description class="muted">10 digits, area code first.</Field.Description>
      </Field.Root>
      <div class="row">
        <button class="button" type="button" onClick={() => setValue('2125550123')}>
          Fill
        </button>
        <button class="button" type="button" onClick={() => setValue('')}>
          Clear
        </button>
      </div>
      <p class="muted masked-input-raw">Raw: {value() || '(empty)'}</p>
      <p class="muted masked-input-formatted">
        Formatted: {MaskedInput.format(value(), mask) || '(empty)'}
      </p>
      <p class="muted masked-input-change">Last change: {change()}</p>
    </div>
  )
}
