<script lang="ts">
  import type { Snippet } from "svelte"

  let { children, collapsed }: { children?: Snippet; collapsed?: boolean } = $props()
</script>

<div>
  <header>Guest layout</header>
  <p>Collapsed {String(collapsed)}</p>
  {@render children?.()}
</div>
