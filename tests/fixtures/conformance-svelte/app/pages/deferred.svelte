<script module lang="ts">
  import type { PageMeta } from "hamur/app"

  export const meta = { rules: { stream: true } } satisfies PageMeta
</script>

<script lang="ts">
  import { Await, useData } from "@hamur/adapter-svelte"

  const data = useData<{ fast: number; slow: Promise<number> }>()
</script>

<main>
  <h1>K68 deferred</h1>
  <p id="k68-fast">{`K68 fast: ${data.value.fast}`}</p>
  <Await resolve={data.value.slow}>
    {#snippet fallback()}<p id="k68-waiting">K68 waiting</p>{/snippet}
    {#snippet children(value)}<p id="k68-slow">{`K68 slow: ${value}`}</p>{/snippet}
  </Await>
</main>
