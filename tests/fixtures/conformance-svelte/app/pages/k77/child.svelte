<script module lang="ts">
  import { read } from "@hamur/adapter-svelte"
  import { k77Chained } from "#server"

  export const reads = { chained: read(k77Chained) }
</script>

<script lang="ts">
  import { useData } from "@hamur/adapter-svelte"

  const data = useData(reads)
</script>

<main>
  <h1>K77 child</h1>
  <p>Data: {JSON.stringify(data.value)}</p>
</main>
