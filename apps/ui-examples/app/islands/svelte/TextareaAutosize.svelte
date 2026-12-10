<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { TextareaAutosize } from '@hamur/ui-svelte/textarea-autosize'
  import { play } from './_play'
</script>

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
