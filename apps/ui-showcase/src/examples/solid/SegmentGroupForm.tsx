import { createSignal, For, Show } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { Form } from '@hamur/ui-solid/form'
import { SegmentGroup } from '@hamur/ui-solid/segment-group'

const views = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
]
const block = (props: Record<string, unknown>) => <div {...props} />

export default function SegmentGroupFormExample() {
  const [submitted, setSubmitted] = createSignal('')
  return (
    <Form
      class="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="view" class="field">
        <Field.Label class="segment-group-label" nativeLabel={false} render={block}>
          Default view
        </Field.Label>
        <SegmentGroup.Root class="segment-group" defaultValue="week">
          <SegmentGroup.Indicator class="segment-group-indicator" />
          <For each={views}>
            {(view) => (
              <SegmentGroup.Item class="segment-group-item" value={view.value}>
                {view.label}
              </SegmentGroup.Item>
            )}
          </For>
        </SegmentGroup.Root>
      </Field.Root>
      <div class="row">
        <button class="button" type="submit">
          Save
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
