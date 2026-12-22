<script module lang="ts">
  import { read } from "@hamur/adapter-svelte"
  import { getVisit } from "#server"

  export const reads = { visit: read(getVisit) }
</script>

<script lang="ts">
  import type { Snippet } from "svelte"

  let { children }: { children?: Snippet } = $props()
</script>

<div>
  <header>Shelf</header>
  {@render children?.()}
</div>
