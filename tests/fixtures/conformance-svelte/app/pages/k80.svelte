<script module lang="ts">
  import { read } from "@hamur/adapter-svelte"
  import { loadK80 } from "#server"

  export const reads = { k80: read(loadK80) }
</script>

<script lang="ts">
  import { Link, useData } from "@hamur/adapter-svelte"

  const data = useData(reads)
  const value = $derived(data.value.k80)
</script>

<main>
  <h1>K80</h1>
  <p>{`K80 user: ${value.user} · ${value.greeting} · set on ${value.side}`}</p>
  <p><Link to="/k80?again=1">K80 again</Link></p>
</main>
