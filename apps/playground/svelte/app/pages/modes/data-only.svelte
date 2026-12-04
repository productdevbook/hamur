<script module lang="ts">
  export const meta = { ssr: "data-only" }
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
