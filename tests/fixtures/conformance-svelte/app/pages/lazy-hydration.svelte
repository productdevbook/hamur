<script module lang="ts">
  import { defineLazyHydrationComponent } from "@hamur/adapter-svelte"

  const Counter = defineLazyHydrationComponent("interaction", () => import("../components/LazyCounter.svelte"))
  const Never = defineLazyHydrationComponent("never", () => import("../components/LazyNever.svelte"))
</script>

<script lang="ts">
  let calls = $state(0)
</script>

<main>
  <h1>Lazy hydration</h1>
  <p>hydrated-calls: {calls}</p>
  <Counter start={2} onHydrated={() => calls++} />
  <Never />
</main>
