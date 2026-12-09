<script lang="ts">
  import { Field } from '../../src/field'
  import { Fieldset } from '../../src/fieldset'
  import { Switch } from '../../src/switch'

  let { disabled = false }: { disabled?: boolean } = $props()
</script>

<Fieldset.Root {disabled} data-testid="fieldset">
  <Fieldset.Legend data-testid="legend">Settings</Fieldset.Legend>
  <Field.Root data-testid="field">
    <Field.Control data-testid="control" />
    <Switch.Root data-testid="switch"><Switch.Thumb /></Switch.Root>
  </Field.Root>
</Fieldset.Root>
