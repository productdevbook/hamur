import { createSignal, For, Show } from 'solid-js'
import { ColorPicker } from '@hamur/ui-solid/color-picker'
import { ColorSwatchPicker } from '@hamur/ui-solid/color-swatch-picker'
import { Field } from '@hamur/ui-solid/field'
import { Form } from '@hamur/ui-solid/form'

const presets = ['#e5484d', '#f76b15', '#ffc53d', '#46a758', '#0090ff', '#8e4ec6']

export default function ColorPickerFormExample() {
  const [submitted, setSubmitted] = createSignal('')
  return (
    <Form
      class="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="brand" class="field">
        <Field.Label>Brand color</Field.Label>
        <ColorPicker.Root class="color-picker" required>
          <ColorPicker.Input class="input color-picker-input" placeholder="#rrggbb" />
          <ColorSwatchPicker.Root class="color-swatch-picker" aria-label="Presets">
            <For each={presets}>
              {(color) => <ColorSwatchPicker.Item value={color} class="color-swatch-picker-item" />}
            </For>
          </ColorSwatchPicker.Root>
        </ColorPicker.Root>
        <Field.Description class="muted">Type a color or pick a preset.</Field.Description>
        <Field.Error class="error" match="valueMissing">
          Choose a brand color before you send.
        </Field.Error>
      </Field.Root>
      <button class="button" type="submit">
        Send
      </button>
      <Show when={submitted()}>
        <pre class="output">{submitted()}</pre>
      </Show>
    </Form>
  )
}
