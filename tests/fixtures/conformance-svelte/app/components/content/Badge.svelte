<script lang="ts">
  import type { Snippet } from "svelte"

  let { color, children }: { color: string; children?: Snippet } = $props()
</script>

<span class="badge" data-color={color}>{@render children?.()}</span>
