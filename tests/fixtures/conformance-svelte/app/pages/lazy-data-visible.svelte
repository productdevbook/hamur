<script module lang="ts">
  import { defineLazyHydrationComponent } from "@hamur/adapter-svelte"

  const Data = defineLazyHydrationComponent("visible", () => import("../components/LazyData.svelte"))
</script>

<main>
  <h1>Lazy data visible</h1>
  <Data />
</main>
