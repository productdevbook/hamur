import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'
import { SortableList } from '@hamur/ui-react/sortable-list'

const criteria = ['Speed', 'Price', 'Quality', 'Support']

function GripIcon() {
  return (
    <svg
      className="sortable-list-icon"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01" />
    </svg>
  )
}

export default function SortableListFormExample() {
  const [submitted, setSubmitted] = React.useState('')
  return (
    <Form
      className="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="priorities" className="field">
        <Field.Label className="sortable-list-heading" nativeLabel={false} render={<div />}>
          Rank what matters most
        </Field.Label>
        <SortableList.Root className="sortable-list" defaultValue={criteria}>
          <SortableList.List className="sortable-list-list">
            {(item: string) => (
              <SortableList.Item key={item} className="sortable-list-item" value={item}>
                <SortableList.Handle className="sortable-list-handle">
                  <GripIcon />
                </SortableList.Handle>
                <span className="sortable-list-text">{item}</span>
              </SortableList.Item>
            )}
          </SortableList.List>
        </SortableList.Root>
      </Field.Root>
      <div className="row">
        <button className="button" type="submit">
          Save
        </button>
        <button className="button" type="reset" onClick={() => setSubmitted('')}>
          Reset
        </button>
      </div>
      {submitted ? <pre className="output">{submitted}</pre> : null}
    </Form>
  )
}
