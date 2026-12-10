<script lang="ts">
  import { ToggleGroup } from '../../../src/toggle-group'
  import { Toggle } from '../../../src/toggle'
</script>

<ToggleGroup defaultValue={['left']}>
  <Toggle value="left">Left</Toggle>
  <Toggle value="center">Center</Toggle>
  <Toggle value="right">Right</Toggle>
</ToggleGroup>
