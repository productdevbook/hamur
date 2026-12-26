import { Field, FieldDescription, FieldLabel } from '@hamur/ui/react/field'
import { TextareaAutosize } from '@hamur/ui/react/textarea-autosize'

export default function TextareaAutosizeDemo() {
  return (
    <Field className="w-80 max-w-full">
      <FieldLabel>Message</FieldLabel>
      <TextareaAutosize
        name="message"
        minRows={2}
        maxRows={6}
        defaultValue={'Hi Ada,\nthe draft is ready for review.'}
      />
      <FieldDescription>Grows from two to six lines.</FieldDescription>
    </Field>
  )
}
