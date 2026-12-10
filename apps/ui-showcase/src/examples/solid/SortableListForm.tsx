import { createSignal, Show } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { Form } from '@hamur/ui-solid/form'
import { SortableList } from '@hamur/ui-solid/sortable-list'

const criteria = ['Speed', 'Price', 'Quality', 'Support']
const block = (props: Record<string, unknown>) => <div {...props} />

function GripIcon() {
  return (
    <svg class="sortable-list-icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01" />
    </svg>
  )
}

function renderItem(item: string) {
  return (
    <SortableList.Item class="sortable-list-item" value={item}>
      <SortableList.Handle class="sortable-list-handle">
        <GripIcon />
      </SortableList.Handle>
      <span class="sortable-list-text">{item}</span>
    </SortableList.Item>
  )
}

export default function SortableListFormExample() {
  const [submitted, setSubmitted] = createSignal('')
  return (
    <Form
      class="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="priorities" class="field">
        <Field.Label class="sortable-list-heading" nativeLabel={false} render={block}>
          Rank what matters most
        </Field.Label>
        <SortableList.Root class="sortable-list" defaultValue={criteria}>
          <SortableList.List class="sortable-list-list">{renderItem}</SortableList.List>
        </SortableList.Root>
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
