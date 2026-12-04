<script lang="ts">
  import { createUseFetch } from "@hamur/adapter-svelte"

  const useApi = createUseFetch({ baseURL: "/api", headers: { "x-k": "1" } })
  const result = useApi<{ xk: string | null }>("/xk")
</script>

<main>
  <h1>Created</h1>
  <p>Created: {result.data?.xk ?? "loading"} pending={result.pending}</p>
</main>
