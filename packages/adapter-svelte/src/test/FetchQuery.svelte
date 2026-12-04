<script lang="ts">
  import { setContext } from "svelte"
  import { createUseFetch } from "../index.ts"
  import { APP_KEY } from "../context.ts"
  import { createSource } from "../store.ts"

  let {
    app,
    query,
    defaults,
    client,
  }: { app: unknown; query: { page: number }; defaults: Record<string, unknown>; client: never } = $props()
  setContext(APP_KEY, createSource({ app }))
  const useApi = createUseFetch(defaults, { $fetch: client })
  useApi("/todos", { query })
</script>
