<script module lang="ts">
  import { read } from "@hamur/adapter-svelte"
  import { k77Read } from "#server"

  export const reads = { value: read(k77Read, { from: "k77" }) }
</script>

<script lang="ts">
  import { Link, Outlet, useData } from "@hamur/adapter-svelte"

  const data = useData(reads)
</script>

<main>
  <h1>K77</h1>
  <p>Data: {JSON.stringify(data.value)}</p>
  <p><Link to="/k77/child">K77 child</Link></p>
  <p><Link to="/k77/other">K77 other</Link></p>
  <Outlet />
</main>
