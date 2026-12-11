<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { TextareaAutosize } from '@hamur/ui-svelte/textarea-autosize'
  import { play } from './_play'

  const BIO = 'Product designer in Lisbon.\nI draw interfaces.\nOff screen: tiles and trams.\nAsk me about type.'
  let value = $state('')
</script>

<div class="stack">
  <Field.Root name="bio" class="field">
    <Field.Label>Bio</Field.Label>
    <TextareaAutosize
      class="textarea-autosize"
      {value}
      minRows={2}
      maxRows={8}
      maxlength={280}
      {...play('TextareaAutosize', { onValueChange: (next: string) => (value = next) })}
    />
    <Field.Description class="muted">{value.length} of 280 characters</Field.Description>
  </Field.Root>
  <div class="row">
    <button class="button" type="button" onclick={() => (value = BIO)}>Fill</button>
    <button class="button" type="button" onclick={() => (value = '')}>Clear</button>
  </div>
</div>
