import { createSignal, Show } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { Form } from '@hamur/ui-solid/form'
import { TextareaAutosize } from '@hamur/ui-solid/textarea-autosize'
import { play } from './_play'

const FEEDBACK = 'Fast checkout.\nClear prices.'

export default function TextareaAutosizeFormExample() {
  const [submitted, setSubmitted] = createSignal('')
  return (
    <Form
      class="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="feedback" class="field">
        <Field.Label>Feedback</Field.Label>
        <TextareaAutosize
          class="textarea-autosize"
          defaultValue={FEEDBACK}
          minRows={3}
          maxRows={8}
          required
          {...play('TextareaAutosize')}
        />
        <Field.Error class="error" match="valueMissing">
          Write some feedback.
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
