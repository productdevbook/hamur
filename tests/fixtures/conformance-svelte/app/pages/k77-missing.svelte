<script module lang="ts">
  import { k77Missing } from "#server"
  import { read } from "@hamur/adapter-svelte"

  export const reads = { value: read(k77Missing) }
</script>

<script lang="ts">
  import { useData } from "@hamur/adapter-svelte"

  const data = useData(reads)
</script>

<main>
  <h1>K77 missing</h1>
  <p>Data: {JSON.stringify(data.value)}</p>
</main>
