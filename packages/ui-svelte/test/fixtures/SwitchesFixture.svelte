<script lang="ts">
  import { Switch } from '../../src/switch'

  let { count = 50 }: { count?: number } = $props()
  const items = $derived(Array.from({ length: count }, (_, index) => index))
</script>

{#each items as index (index)}
  <div>
    <Switch.Root class="switch"><Switch.Thumb class="thumb" /></Switch.Root>
  </div>
{/each}
