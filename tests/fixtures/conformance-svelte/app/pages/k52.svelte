<script lang="ts">
  import { useFetch } from "@hamur/adapter-svelte"

  const fetched = useFetch<{ k52: string }>("/api/k52")
</script>

<main>
  <h1>K52</h1>
  <p>K52 data: {fetched.data?.k52 ?? "loading"}</p>
</main>
