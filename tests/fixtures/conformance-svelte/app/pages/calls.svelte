<script lang="ts">
  import { Link, useFetch } from "@hamur/adapter-svelte"

  const result = useFetch<{ calls: number }>("/api/count")
</script>

<main>
  <h1>Calls</h1>
  <p>Calls: {result.data?.calls ?? "loading"}</p>
  <p>Status: {result.status}</p>
  <Link to="/about">About</Link>
</main>
