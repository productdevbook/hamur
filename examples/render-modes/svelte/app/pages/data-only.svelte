<script module lang="ts">
  import type { PageMeta } from "hamur/app"
  import { read } from "@hamur/adapter-svelte"

  const listRows = () => [
    { id: 1, label: "Visits" },
    { id: 2, label: "Signups" },
  ]

  export const reads = { rows: read(listRows) }

  export const meta = { ssr: "data-only" } satisfies PageMeta
</script>

<script lang="ts">
  import { useData } from "@hamur/adapter-svelte"

  const data = useData(reads)
</script>

<main>
  <h1>data-only</h1>
  <ul>
    {#each data.value.rows as row (row.id)}
      <li>{row.label}</li>
    {/each}
  </ul>
</main>
