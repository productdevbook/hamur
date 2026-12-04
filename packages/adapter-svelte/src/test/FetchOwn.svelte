<script lang="ts">
  import { createUseFetch } from "../index.ts"
  import { probe } from "./probe.ts"

  const useOwn = createUseFetch((options) => ({ ...options, baseURL: "/fn" }), { $fetch: probe.client as never })
  const result = useOwn<{ path: string }>("/x")
</script>

<p>{String(result.data?.path)}</p>
