import * as React from 'react'
import { Editable } from '@hamur/ui-react/editable'
import { Field } from '@hamur/ui-react/field'
import { play } from './_play'

export default function EditableExample() {
  const [name, setName] = React.useState('Ada Lovelace')
  return (
    <Field.Root className="field">
      <Field.Label>Display name</Field.Label>
      <Editable.Root
        className="editable"
        value={name}
        placeholder="Add a display name"
        {...play('Root', { onValueChange: (next: string) => setName(next) })}
      >
        <Editable.Preview className="editable-preview" {...play('Preview')} />
        <Editable.Input className="editable-input" {...play('Input')} />
      </Editable.Root>
      <Field.Description className="muted">
        Press the name to edit it; Enter saves and Escape cancels.
      </Field.Description>
    </Field.Root>
  )
}
