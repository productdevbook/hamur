import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { TextareaAutosize } from '@/components/ui/textarea-autosize'

export default function TextareaAutosizeDemo() {
  return (
    <Field className="w-80">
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
