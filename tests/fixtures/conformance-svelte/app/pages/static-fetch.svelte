<script lang="ts">
  import { useFetch, useState } from "@hamur/adapter-svelte"

  const result = useFetch<number>("/api/n")
  const k48 = useState("k48", () => (import.meta.server ? "from-build" : "from-client"))
</script>

<main>
  <p>Fetch: {result.data ?? "none"}</p>
  <p>State: {k48.value}</p>
</main>
