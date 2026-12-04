<script lang="ts">
  import type { Snippet } from "svelte"

  let { children }: { children?: Snippet } = $props()
  let count = $state(0)
</script>

<section>
  <button type="button" id="layout-count" onclick={() => count++}>Layout count {count}</button>
  {@render children?.()}
</section>
