import * as React from 'react'
import { Editable } from '@hamur/ui-react/editable'
import { Field } from '@hamur/ui-react/field'
import { play } from './_play'

export default function EditableTriggersExample() {
  const [title, setTitle] = React.useState('Quarterly report')
  return (
    <Field.Root className="field">
      <Field.Label>Project</Field.Label>
      <Editable.Root
        className="editable"
        value={title}
        activationMode="dblclick"
        {...play('Root', { onValueChange: (next: string) => setTitle(next) })}
      >
        <Editable.Preview className="editable-preview" {...play('Preview')} />
        <Editable.Input className="editable-input" {...play('Input')} />
        <Editable.EditTrigger className="editable-trigger" {...play('EditTrigger')}>
          <svg className="editable-icon" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M11 2.5l2.5 2.5L6 12.5H3.5V10z" />
          </svg>
        </Editable.EditTrigger>
        <Editable.SubmitTrigger className="editable-trigger" {...play('SubmitTrigger')}>
          <svg className="editable-icon" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M3 8.5l3 3 7-7" />
          </svg>
        </Editable.SubmitTrigger>
        <Editable.CancelTrigger className="editable-trigger" {...play('CancelTrigger')}>
          <svg className="editable-icon" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
        </Editable.CancelTrigger>
      </Editable.Root>
      <Field.Description className="muted">
        Double-click the title, or press Edit, to rename it.
      </Field.Description>
    </Field.Root>
  )
}
