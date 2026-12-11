import { Field } from '@hamur/ui-solid/field'
import { TextareaAutosize } from '@hamur/ui-solid/textarea-autosize'
import { play } from './_play'

export default function TextareaAutosizeExample() {
  return (
    <Field.Root name="message" class="field">
      <Field.Label>Message</Field.Label>
      <TextareaAutosize
        class="textarea-autosize"
        minRows={2}
        maxRows={6}
        placeholder="Write a message"
        {...play('TextareaAutosize')}
      />
      <Field.Description class="muted">Grows from 2 to 6 lines, then scrolls.</Field.Description>
    </Field.Root>
  )
}
