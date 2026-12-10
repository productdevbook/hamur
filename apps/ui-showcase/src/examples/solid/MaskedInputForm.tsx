import { createSignal, Show } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { Form } from '@hamur/ui-solid/form'
import { MaskedInput } from '@hamur/ui-solid/masked-input'
import { play } from '../play'

export default function MaskedInputFormExample() {
  const [submitted, setSubmitted] = createSignal('')
  return (
    <Form
      class="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="phone" class="field">
        <Field.Label>Phone number</Field.Label>
        <MaskedInput.Root
          class="masked-input"
          mask="(999) 999-9999"
          defaultValue="2125550123"
          required
          {...play('Root')}
        >
          <MaskedInput.Input
            class="input masked-input-input"
            autocomplete="tel-national"
            {...play('Input')}
          />
          <MaskedInput.Guide class="masked-input-guide" {...play('Guide')} />
        </MaskedInput.Root>
        <Field.Description class="muted">10 digits, area code first.</Field.Description>
        <Field.Error class="error" match="valueMissing">
          Enter a phone number.
        </Field.Error>
        <Field.Error class="error" match="patternMismatch">
          Enter all 10 digits.
        </Field.Error>
      </Field.Root>
      <div class="row">
        <button class="button" type="submit">
          Send
        </button>
        <button class="button" type="reset" onClick={() => setSubmitted('')}>
          Reset
        </button>
      </div>
      <Show when={submitted()}>
        <pre class="output">{submitted()}</pre>
      </Show>
    </Form>
  )
}
