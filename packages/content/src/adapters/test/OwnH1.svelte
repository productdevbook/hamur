<script lang="ts">
  import type { Snippet } from "svelte"

  let { id, children }: { id?: string; children?: Snippet } = $props()
</script>

<h1 data-own {id}>{@render children?.()}</h1>
