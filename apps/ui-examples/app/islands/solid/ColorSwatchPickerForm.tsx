import { createSignal, For, Show } from 'solid-js'
import { ColorSwatchPicker } from '@hamur/ui-solid/color-swatch-picker'
import { Field } from '@hamur/ui-solid/field'
import { Form } from '@hamur/ui-solid/form'
import { play } from './_play'

const tokens = [
  { name: 'Danger', value: '#e5484d' },
  { name: 'Warning', value: '#f76b15' },
  { name: 'Caution', value: '#ffc53d' },
  { name: 'Success', value: '#46a758' },
  { name: 'Info', value: '#0090ff' },
  { name: 'Brand', value: '#8e4ec6' },
]

export default function ColorSwatchPickerFormExample() {
  const [submitted, setSubmitted] = createSignal('')
  return (
    <Form
      class="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="accent" class="field">
        <Field.Label>Accent token</Field.Label>
        <ColorSwatchPicker.Root class="color-swatch-picker" required {...play('Root')}>
          <For each={tokens}>
            {(t) => (
              <ColorSwatchPicker.Item
                value={t.value}
                aria-label={t.name}
                class="color-swatch-picker-item"
                {...play('Item')}
              />
            )}
          </For>
        </ColorSwatchPicker.Root>
        <Field.Description class="muted">Buttons and links use this token.</Field.Description>
        <Field.Error class="error" match="valueMissing">
          Choose an accent token before you save.
        </Field.Error>
      </Field.Root>
      <button class="button" type="submit">
        Save
      </button>
      <Show when={submitted()}>
        <pre class="output">{submitted()}</pre>
      </Show>
    </Form>
  )
}
