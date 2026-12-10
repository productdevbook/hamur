import { createSignal } from 'solid-js'
import { Editable } from '@hamur/ui-solid/editable'
import { Field } from '@hamur/ui-solid/field'
import { play } from './_play'

export default function EditableExample() {
  const [name, setName] = createSignal('Ada Lovelace')
  return (
    <Field.Root class="field">
      <Field.Label>Display name</Field.Label>
      <Editable.Root
        class="editable"
        value={name()}
        placeholder="Add a display name"
        {...play('Root', { onValueChange: (next: string) => setName(next) })}
      >
        <Editable.Preview class="editable-preview" {...play('Preview')} />
        <Editable.Input class="editable-input" {...play('Input')} />
      </Editable.Root>
      <Field.Description class="muted">
        Press the name to edit it; Enter saves and Escape cancels.
      </Field.Description>
    </Field.Root>
  )
}
