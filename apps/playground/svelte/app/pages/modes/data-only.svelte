<script module lang="ts">
  import type { PageMeta } from "hamur/app"

  export const meta = { ssr: "data-only" } satisfies PageMeta
</script>

<script lang="ts">
  import { useData } from "@hamur/adapter-svelte"

  const data = useData<{ rows: Array<{ id: number; label: string }> }>()
</script>

<main>
  <h1>data-only</h1>
  <ul>
    {#each data.value.rows as row (row.id)}
      <li>{row.label}</li>
    {/each}
  </ul>
</main>
