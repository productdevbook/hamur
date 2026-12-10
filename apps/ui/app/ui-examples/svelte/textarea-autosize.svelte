<script lang="ts">
  import { Field, FieldDescription, FieldLabel } from '#lib/components/ui/field/index.js'
  import { TextareaAutosize } from '#lib/components/ui/textarea-autosize/index.js'
</script>

<Field class="w-80">
  <FieldLabel>Message</FieldLabel>
  <TextareaAutosize
    name="message"
    minRows={2}
    maxRows={6}
    defaultValue={'Hi Ada,\nthe draft is ready for review.'}
  />
  <FieldDescription>Grows from two to six lines.</FieldDescription>
</Field>
