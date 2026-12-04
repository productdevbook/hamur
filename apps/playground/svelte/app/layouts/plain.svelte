<script lang="ts">
  import type { Snippet } from "svelte"

  let { children }: { children?: Snippet } = $props()
</script>

<div>
  <header>Plain layout</header>
  {@render children?.()}
</div>
