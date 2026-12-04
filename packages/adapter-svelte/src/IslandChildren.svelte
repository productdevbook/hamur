<script lang="ts">
  import type { Snippet } from "svelte"

  let { slot }: { slot: Snippet } = $props()
</script>

{@render slot()}
