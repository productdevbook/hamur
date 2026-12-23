<script module lang="ts">
  import { loadK52 } from "#server"
  import { read } from "@hamur/adapter-svelte"

  export const reads = { k52: read(loadK52) }
</script>

<script lang="ts">
  import { useFetch } from "@hamur/adapter-svelte"

  const fetched = useFetch<{ k52: string }>("/api/k52")
</script>

<main>
  <h1>K52</h1>
  <p>K52 data: {fetched.data?.k52 ?? "loading"}</p>
</main>
