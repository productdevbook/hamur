import { createSignal } from 'solid-js'
import { Editable } from '@hamur/ui-solid/editable'
import { Field } from '@hamur/ui-solid/field'
import { play } from './_play'

export default function EditableMultilineExample() {
  const [bio, setBio] = createSignal(
    'Mathematician and writer.\nWrote the first published program.',
  )
  return (
    <Field.Root class="field">
      <Field.Label>Bio</Field.Label>
      <Editable.Root
        class="editable"
        value={bio()}
        autoResize
        placeholder="Add a bio"
        {...play('Root', { onValueChange: (next: string) => setBio(next) })}
      >
        <Editable.Preview class="editable-preview" {...play('Preview')} />
        <Editable.Input
          class="editable-input"
          render={(props: Record<string, unknown>) => <textarea {...props} />}
          {...play('Input')}
        />
      </Editable.Root>
      <Field.Description class="muted">
        Enter adds a line; Ctrl+Enter or Cmd+Enter saves and Escape cancels.
      </Field.Description>
    </Field.Root>
  )
}
