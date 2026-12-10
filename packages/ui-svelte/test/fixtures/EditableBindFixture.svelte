<script lang="ts">
  import { Editable } from '../../src/editable'

  let { value = $bindable('Bound'), editing = $bindable(false) }: Record<string, any> = $props()
</script>

<Editable.Root bind:value bind:editing>
  <Editable.Preview data-testid="preview" />
  <Editable.Input data-testid="input" aria-label="Name" />
  <Editable.EditTrigger data-testid="edit">Edit</Editable.EditTrigger>
</Editable.Root>
