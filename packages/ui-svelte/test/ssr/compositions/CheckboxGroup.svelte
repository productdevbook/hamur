<script lang="ts">
  import { CheckboxGroup } from '../../../src/checkbox-group'
  import { Checkbox } from '../../../src/checkbox'
</script>

<CheckboxGroup defaultValue={['red']} allValues={['red', 'green']}>
  <Checkbox.Root parent>
    <Checkbox.Indicator />
  </Checkbox.Root>
  <Checkbox.Root value="red">
    <Checkbox.Indicator />
  </Checkbox.Root>
  <Checkbox.Root value="green">
    <Checkbox.Indicator />
  </Checkbox.Root>
</CheckboxGroup>
