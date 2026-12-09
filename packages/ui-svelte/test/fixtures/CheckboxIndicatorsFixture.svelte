<script lang="ts">
  import { Checkbox } from '../../src/checkbox'

  let checked = $state(true)
</script>

<svelte:element this={'style'}>
  {'@keyframes test-anim { to { opacity: 0; } } .animation-test-indicator[data-ending-style] { animation: test-anim 1ms; }'}
</svelte:element>
<button onclick={() => (checked = false)}>Uncheck</button>
{#each Array.from({ length: 10 }, (_, index) => index) as index (index)}
  <Checkbox.Root {checked}>
    <Checkbox.Indicator class="animation-test-indicator" data-testid={`indicator-${index}`} />
  </Checkbox.Root>
{/each}
