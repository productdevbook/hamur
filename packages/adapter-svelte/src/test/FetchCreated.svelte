<script lang="ts">
  import { createUseFetch } from "../index.ts"

  const useApi = createUseFetch({ baseURL: "/api", headers: { "x-k": "1" } })
  const todos = useApi<{ path: string }>("/todos")
  const other = useApi<{ path: string }>("/other", { baseURL: "/v2", headers: { "x-k": "2" } })
</script>

<p>{todos.data?.path}|{other.data?.path}</p>
