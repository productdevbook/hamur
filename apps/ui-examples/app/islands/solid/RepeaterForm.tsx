import { createSignal, Show } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { Fieldset } from '@hamur/ui-solid/fieldset'
import { Form } from '@hamur/ui-solid/form'
import { Repeater } from '@hamur/ui-solid/repeater'

const phones = [{ id: 'first' }]
let added = 0
const createPhone = () => ({ id: `phone-${(added += 1)}` })

export default function RepeaterFormExample() {
  const [errors, setErrors] = createSignal<Record<string, string>>({})
  const [submitted, setSubmitted] = createSignal('')
  return (
    <Form
      class="stack repeater"
      errors={errors()}
      onFormSubmit={(values, details) => {
        const form = details.event.target as HTMLFormElement
        const short = Object.entries(values)
          .filter(([name, value]) => name.endsWith('.number') && String(value).length < 7)
          .map(([name]) => [name, 'Enter at least 7 digits.'])
        setErrors(Object.fromEntries(short))
        setSubmitted(
          short.length
            ? ''
            : [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'),
        )
      }}
    >
      <Repeater.Root
        class="repeater"
        name="phones"
        defaultValue={phones}
        createItem={createPhone}
        min={1}
      >
        <Repeater.List class="repeater-list" aria-label="Phone numbers">
          {(phone: { id: string }, row) => (
            <Repeater.Item class="repeater-item" value={phone}>
              <Fieldset.Root class="repeater-fields">
                <Fieldset.Legend class="repeater-legend">Phone {row.index + 1}</Fieldset.Legend>
                <Field.Root name={row.name('number')} class="field">
                  <Field.Label>Number</Field.Label>
                  <Field.Control class="input" type="tel" required />
                  <Field.Error class="error" />
                </Field.Root>
                <Field.Root name={row.name('kind')} class="field">
                  <Field.Label>Kind</Field.Label>
                  <Field.Control class="input" defaultValue="mobile" />
                </Field.Root>
              </Fieldset.Root>
              <Repeater.Remove class="button repeater-remove">Remove</Repeater.Remove>
            </Repeater.Item>
          )}
        </Repeater.List>
        <div class="row">
          <Repeater.Add class="button">Add phone</Repeater.Add>
          <Repeater.Undo class="button">Undo remove</Repeater.Undo>
        </div>
      </Repeater.Root>
      <div class="row">
        <button class="button" type="submit">
          Save
        </button>
        <button
          class="button"
          type="reset"
          onClick={() => {
            setErrors({})
            setSubmitted('')
          }}
        >
          Reset
        </button>
      </div>
      <Show when={submitted()}>
        <pre class="repeater-output">{submitted()}</pre>
      </Show>
    </Form>
  )
}
