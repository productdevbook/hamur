import { Field } from '@hamur/ui-solid/field'
import { TextareaAutosize } from '@hamur/ui-solid/textarea-autosize'
import { play } from '../play'

const TEMPLATE = 'Steps to reproduce:\n1.\n2.\nExpected:\nActual:'

export default function TextareaAutosizeActionsExample() {
  let textarea: HTMLTextAreaElement | undefined
  const actions: { current: TextareaAutosize.Actions | null } = { current: null }
  function insert() {
    if (!textarea) return
    textarea.value = TEMPLATE
    actions.current?.updateHeight()
  }
  return (
    <div class="stack">
      <Field.Root name="report" class="field">
        <Field.Label>Bug report</Field.Label>
        <TextareaAutosize
          ref={(element: HTMLTextAreaElement) => (textarea = element)}
          actionsRef={actions}
          class="textarea-autosize"
          minRows={2}
          {...play('TextareaAutosize')}
        />
        <Field.Description class="muted">
          The template is written from script, so updateHeight() sizes the field for it.
        </Field.Description>
      </Field.Root>
      <div class="row">
        <button class="button" type="button" onClick={insert}>
          Insert template
        </button>
      </div>
    </div>
  )
}
