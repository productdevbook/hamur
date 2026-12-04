<script module lang="ts">
  export const meta = { ssr: "data-only" }
</script>

<script lang="ts">
  import { useData } from "@hamur/adapter-svelte"
  import type { Route } from "./+types/data-only"

  const data = useData<Route.Name>()
</script>

<main>
  <h1>data-only</h1>
  <ul>
    {#each data.value.rows as row (row.id)}
      <li>{row.label}</li>
    {/each}
  </ul>
</main>
