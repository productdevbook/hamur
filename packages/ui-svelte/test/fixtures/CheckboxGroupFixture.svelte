<script lang="ts">
  import { Checkbox } from '../../src/checkbox'
  import { CheckboxGroup } from '../../src/checkbox-group'

  let {
    values = ['a', 'b', 'c'],
    disabledValue,
    ...props
  }: { values?: string[]; disabledValue?: string; [key: string]: unknown } = $props()
</script>

<CheckboxGroup allValues={values} data-testid="group" {...props}>
  <Checkbox.Root parent data-testid="parent" />
  {#each values as value (value)}
    <Checkbox.Root {value} disabled={value === disabledValue} data-testid={value} />
  {/each}
</CheckboxGroup>
