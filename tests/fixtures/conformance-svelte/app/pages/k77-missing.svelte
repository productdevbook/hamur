<script lang="ts">
  import { useData } from "@hamur/adapter-svelte"

  const data = useData()
</script>

<main>
  <h1>K77 missing</h1>
  <p>Data: {JSON.stringify(data.value)}</p>
</main>
