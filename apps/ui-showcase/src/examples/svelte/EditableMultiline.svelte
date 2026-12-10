<script lang="ts">
  import { Editable } from '@hamur/ui-svelte/editable'
  import { Field } from '@hamur/ui-svelte/field'
  import { play } from '../play'

  let bio = $state('Mathematician and writer.\nWrote the first published program.')
</script>

{#snippet textarea(props: Record<string, unknown>)}
  <textarea {...props}></textarea>
{/snippet}

<Field.Root class="field">
  <Field.Label>Bio</Field.Label>
  <Editable.Root
    class="editable"
    value={bio}
    autoResize
    placeholder="Add a bio"
    {...play('Root', { onValueChange: (next: string) => (bio = next) })}
  >
    <Editable.Preview class="editable-preview" {...play('Preview')} />
    <Editable.Input class="editable-input" render={textarea} {...play('Input')} />
  </Editable.Root>
  <Field.Description class="muted">
    Enter adds a line; Ctrl+Enter or Cmd+Enter saves and Escape cancels.
  </Field.Description>
</Field.Root>
