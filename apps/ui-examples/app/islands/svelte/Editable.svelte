<script lang="ts">
  import { Editable } from '@hamur/ui-svelte/editable'
  import { Field } from '@hamur/ui-svelte/field'
  import { play } from './_play'

  let name = $state('Ada Lovelace')
</script>

<Field.Root class="field">
  <Field.Label>Display name</Field.Label>
  <Editable.Root
    class="editable"
    value={name}
    placeholder="Add a display name"
    {...play('Root', { onValueChange: (next: string) => (name = next) })}
  >
    <Editable.Preview class="editable-preview" {...play('Preview')} />
    <Editable.Input class="editable-input" {...play('Input')} />
  </Editable.Root>
  <Field.Description class="muted">
    Press the name to edit it; Enter saves and Escape cancels.
  </Field.Description>
</Field.Root>
