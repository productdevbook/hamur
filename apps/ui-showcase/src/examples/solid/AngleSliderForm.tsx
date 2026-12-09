import { createSignal, Show } from 'solid-js'
import { AngleSlider } from '@hamur/ui-solid/angle-slider'
import { Field } from '@hamur/ui-solid/field'
import { Form } from '@hamur/ui-solid/form'

export default function AngleSliderFormExample() {
  const [submitted, setSubmitted] = createSignal('')
  return (
    <Form
      class="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="heading" class="field angle-slider-field">
        <Field.Label>Heading</Field.Label>
        <AngleSlider.Root class="angle-slider" defaultValue={90} step={5}>
          <AngleSlider.Control class="angle-slider-control">
            <AngleSlider.Indicator class="angle-slider-indicator" />
            <AngleSlider.Value class="angle-slider-value" />
            <AngleSlider.Thumb class="slider-thumb angle-slider-thumb" />
          </AngleSlider.Control>
        </AngleSlider.Root>
        <Field.Description class="muted">
          Arrows turn it by 5°, Shift and Page Up or Down by 15°.
        </Field.Description>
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
