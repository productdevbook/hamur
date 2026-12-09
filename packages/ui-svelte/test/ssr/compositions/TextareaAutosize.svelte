<script lang="ts">
  import { Field } from '../../../src/field'
  import { TextareaAutosize } from '../../../src/textarea-autosize'
</script>

<Field.Root>
  <Field.Label>Message</Field.Label>
  <TextareaAutosize
    name="message"
    minRows={2}
    maxRows={6}
    placeholder="Write a message"
    defaultValue={'line 1\nline 2\nline 3'}
  />
</Field.Root>
<p>after</p>
