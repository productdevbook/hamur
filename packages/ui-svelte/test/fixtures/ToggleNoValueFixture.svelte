<script lang="ts">
  import { Toggle } from '../../src/toggle'
  import { ToggleGroup } from '../../src/toggle-group'
</script>

<ToggleGroup defaultValue={['x']}>
  <Toggle data-testid="novalue">No value</Toggle>
</ToggleGroup>
