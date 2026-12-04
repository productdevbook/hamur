<script module lang="ts">
  import { defineLazyHydrationComponent } from "../index.ts"

  const Counter = defineLazyHydrationComponent("interaction", () => import("./LazyChild.svelte"))
</script>

<main><Counter start={2} /></main>
