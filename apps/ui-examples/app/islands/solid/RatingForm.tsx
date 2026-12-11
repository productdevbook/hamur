import { createSignal, For, Show } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { Form } from '@hamur/ui-solid/form'
import { Rating } from '@hamur/ui-solid/rating'

const stars = [1, 2, 3, 4, 5]

export default function RatingFormExample() {
  const [submitted, setSubmitted] = createSignal('')
  return (
    <Form
      class="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="stay" class="field">
        <Field.Label class="rating-label">Rate your stay</Field.Label>
        <Rating.Root class="rating" required>
          <For each={stars}>{(star) => <Rating.Item value={star} class="rating-item" />}</For>
        </Rating.Root>
        <Field.Description class="muted">From 1 star (poor) to 5 (excellent).</Field.Description>
        <Field.Error class="error" match="valueMissing">
          Choose a rating before you send.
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
