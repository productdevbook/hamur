<script lang="ts">
  import { Toggle } from '../../src/toggle'

  let { pressed = $bindable(false) }: { pressed?: boolean } = $props()
</script>

<Toggle bind:pressed data-testid="toggle">Bold</Toggle>
<output data-testid="out">{String(pressed)}</output>
