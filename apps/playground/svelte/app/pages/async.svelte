<script lang="ts">
  import { Link, useFetch } from "@hamur/adapter-svelte"

  const result = useFetch<{ value: string }>("/api/async")
</script>

<main>
  <h1>Async: {result.data?.value ?? "loading"}</h1>
  <nav>
    <Link to="/">Home</Link>
  </nav>
</main>
