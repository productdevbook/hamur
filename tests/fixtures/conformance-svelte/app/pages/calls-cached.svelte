<script lang="ts">
  import { $fetch as fetchJson } from "hamur/app"
  import { Link, useAsyncData } from "@hamur/adapter-svelte"

  const result = useAsyncData("cached-count", () => fetchJson<{ calls: number }>("/api/count"), {
    getCachedData: (key, app) => app.asyncData.get<{ calls: number }>(key)?.data,
  })
</script>

<main>
  <h1>Calls cached</h1>
  <p>Calls: {result.data?.calls ?? "loading"}</p>
  <Link to="/about">About</Link>
</main>
