<script module lang="ts">
  import { ErrorBoundary, defineLazyHydrationComponent } from "@hamur/adapter-svelte"

  const Counter = defineLazyHydrationComponent("interaction", () => import("../components/LazyCounter.svelte"))
  const Never = defineLazyHydrationComponent("never", () => import("../components/LazyNever.svelte"))
  const Broken = defineLazyHydrationComponent("interaction", async () => {
    if (typeof document !== "undefined") throw new Error("offline")
    return import("../components/LazyCounter.svelte")
  })
  const Empty = defineLazyHydrationComponent("never", async () => {
    if (typeof document !== "undefined") Object.assign(globalThis, { __lazyEmptyLoaded: true })
    return import("../components/LazyEmpty.svelte")
  })
</script>

<script lang="ts">
  let calls = $state(0)
</script>

<main>
  <h1>Lazy hydration</h1>
  <p>hydrated-calls: {calls}</p>
  <Counter start={2} onHydrated={() => calls++} />
  <Never />
  <Empty />
  <ErrorBoundary>
    {#snippet fallback()}<p>Caught lazy import</p>{/snippet}
    <Broken start={9} />
  </ErrorBoundary>
</main>
