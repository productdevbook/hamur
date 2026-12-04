<script lang="ts">
  import type { Snippet } from "svelte"
  import { createError } from "hamur/app"

  let { children }: { children?: Snippet } = $props()

  throw createError({ status: 418, message: "layout teapot" })
</script>

<div>
  <header>Broken layout</header>
  {@render children?.()}
</div>
