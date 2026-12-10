import { createSignal } from 'solid-js'
import { Editable } from '@hamur/ui-solid/editable'
import { Field } from '@hamur/ui-solid/field'
import { play } from './_play'

export default function EditableTriggersExample() {
  const [title, setTitle] = createSignal('Quarterly report')
  return (
    <Field.Root class="field">
      <Field.Label>Project</Field.Label>
      <Editable.Root
        class="editable"
        value={title()}
        activationMode="dblclick"
        {...play('Root', { onValueChange: (next: string) => setTitle(next) })}
      >
        <Editable.Preview class="editable-preview" {...play('Preview')} />
        <Editable.Input class="editable-input" {...play('Input')} />
        <Editable.EditTrigger class="editable-trigger" {...play('EditTrigger')}>
          <svg class="editable-icon" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M11 2.5l2.5 2.5L6 12.5H3.5V10z" />
          </svg>
        </Editable.EditTrigger>
        <Editable.SubmitTrigger class="editable-trigger" {...play('SubmitTrigger')}>
          <svg class="editable-icon" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M3 8.5l3 3 7-7" />
          </svg>
        </Editable.SubmitTrigger>
        <Editable.CancelTrigger class="editable-trigger" {...play('CancelTrigger')}>
          <svg class="editable-icon" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
        </Editable.CancelTrigger>
      </Editable.Root>
      <Field.Description class="muted">
        Double-click the title, or press Edit, to rename it.
      </Field.Description>
    </Field.Root>
  )
}
