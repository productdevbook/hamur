<script module lang="ts">
  import { defineLazyHydrationComponent } from "@hamur/adapter-svelte"

  const Data = defineLazyHydrationComponent("never", () => import("../components/LazyData.svelte"))
</script>

<main>
  <h1>Lazy data never</h1>
  <Data />
</main>
