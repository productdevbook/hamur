<script lang="ts">
  import type { Snippet } from "svelte"
  import { useState } from "@hamur/adapter-svelte"

  let { name, children }: { name: string; children?: Snippet } = $props()
  const count = useState("count", 0)
  let shown = $state(true)
</script>

<div id={`shared-${name}`}>
  <button type="button" id={`count-${name}`} onclick={() => count.value++}>{`count ${count.value}`}</button>
  {#if shown}
    {@render children?.()}
  {/if}
  <button type="button" id={`toggle-${name}`} onclick={() => (shown = !shown)}>toggle</button>
</div>
