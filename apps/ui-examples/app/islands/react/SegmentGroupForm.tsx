import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'
import { SegmentGroup } from '@hamur/ui-react/segment-group'

const views = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
]

export default function SegmentGroupFormExample() {
  const [submitted, setSubmitted] = React.useState('')
  return (
    <Form
      className="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="view" className="field">
        <Field.Label className="segment-group-label" nativeLabel={false} render={<div />}>
          Default view
        </Field.Label>
        <SegmentGroup.Root className="segment-group" defaultValue="week">
          <SegmentGroup.Indicator className="segment-group-indicator" />
          {views.map((view) => (
            <SegmentGroup.Item key={view.value} className="segment-group-item" value={view.value}>
              {view.label}
            </SegmentGroup.Item>
          ))}
        </SegmentGroup.Root>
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
