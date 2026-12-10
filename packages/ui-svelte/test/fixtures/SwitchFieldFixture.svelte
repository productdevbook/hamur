<script lang="ts">
  import { Field } from '../../src/field'
  import { Switch } from '../../src/switch'

  let {
    label = true,
    labelId = undefined,
    disabled = undefined,
    ...rest
  }: {
    label?: boolean
    labelId?: string | undefined
    disabled?: boolean | undefined
    [key: string]: unknown
  } = $props()
</script>

<Field.Root {disabled}>
  {#if label}
    <Field.Label id={labelId}>Notifications</Field.Label>
  {/if}
  <Switch.Root {...rest} />
</Field.Root>
