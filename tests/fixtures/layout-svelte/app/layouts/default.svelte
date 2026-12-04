<script lang="ts">
  import type { Snippet } from "svelte"

  let { children }: { children?: Snippet } = $props()
</script>

<div>
  <header>Default layout</header>
  {@render children?.()}
</div>
