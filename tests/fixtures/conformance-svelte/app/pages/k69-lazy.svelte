<script module lang="ts">
  import { defineLazyHydrationComponent } from "@hamur/adapter-svelte"

  const Counter = defineLazyHydrationComponent("visible", () => import("../components/LazyCounter.svelte"))
  const Never = defineLazyHydrationComponent("never", () => import("../components/LazyNever.svelte"))
  const Data = defineLazyHydrationComponent("never", () => import("../components/LazyData.svelte"))
</script>

<script lang="ts">
  let calls = $state(0)
</script>

<main>
  <h1>K69 lazy</h1>
  <p>hydrated-calls: {calls}</p>
  <div style="height: 3000px"></div>
  <Counter start={2} onHydrated={() => calls++} />
  <Never />
  <Data />
</main>
