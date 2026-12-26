import { Field, FieldDescription, FieldLabel } from '@hamur/ui/solid/field'
import { TextareaAutosize } from '@hamur/ui/solid/textarea-autosize'

export default function TextareaAutosizeDemo() {
  return (
    <Field class="w-80 max-w-full">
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
