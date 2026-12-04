<script lang="ts">
  import { useFetch, useHead } from "@hamur/adapter-svelte"

  useHead({ script: [{ innerHTML: "window.marker=1" }] })
  const result = useFetch<{ value: string }>("/api/async")
</script>

<main>
  <h1>Async: {result.data?.value ?? "loading"}</h1>
</main>
