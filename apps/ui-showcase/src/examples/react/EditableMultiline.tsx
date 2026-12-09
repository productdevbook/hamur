import * as React from 'react'
import { Editable } from '@hamur/ui-react/editable'
import { Field } from '@hamur/ui-react/field'
import { play } from '../play'

export default function EditableMultilineExample() {
  const [bio, setBio] = React.useState(
    'Mathematician and writer.\nWrote the first published program.',
  )
  return (
    <Field.Root className="field">
      <Field.Label>Bio</Field.Label>
      <Editable.Root
        className="editable"
        value={bio}
        autoResize
        placeholder="Add a bio"
        {...play('Root', { onValueChange: (next: string) => setBio(next) })}
      >
        <Editable.Preview className="editable-preview" {...play('Preview')} />
        <Editable.Input className="editable-input" render={<textarea />} {...play('Input')} />
      </Editable.Root>
      <Field.Description className="muted">
        Enter adds a line; Ctrl+Enter or Cmd+Enter saves and Escape cancels.
      </Field.Description>
    </Field.Root>
  )
}
