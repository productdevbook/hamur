<script lang="ts">
  import type { Snippet } from "svelte"

  let { color, children }: { color: string; children?: Snippet } = $props()
</script>

<span data-color={color}>{@render children?.()}</span>
