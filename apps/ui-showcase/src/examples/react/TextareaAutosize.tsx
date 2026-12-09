import { Field } from '@hamur/ui-react/field'
import { TextareaAutosize } from '@hamur/ui-react/textarea-autosize'
import { play } from '../play'

export default function TextareaAutosizeExample() {
  return (
    <Field.Root name="message" className="field">
      <Field.Label>Message</Field.Label>
      <TextareaAutosize
        className="textarea-autosize"
        minRows={2}
        maxRows={6}
        placeholder="Write a message"
        {...play('TextareaAutosize')}
      />
      <Field.Description className="muted">
        Grows from 2 to 6 lines, then scrolls.
      </Field.Description>
    </Field.Root>
  )
}
