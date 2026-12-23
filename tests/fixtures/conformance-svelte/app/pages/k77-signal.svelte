<script module lang="ts">
  import { read, searchParam } from "@hamur/adapter-svelte"
  import { k77Aborted } from "#server"

  export const reads = { aborted: read(k77Aborted, { wait: searchParam("wait") }) }
</script>

<script lang="ts">
  import { useData } from "@hamur/adapter-svelte"

  const data = useData(reads)
</script>

<main>
  <h1>K77 signal</h1>
  <p>Data: {JSON.stringify(data.value)}</p>
</main>
