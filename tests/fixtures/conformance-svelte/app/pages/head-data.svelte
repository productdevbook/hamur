<script lang="ts">
  import { useFetch, useHead, useSeoMeta } from "@hamur/adapter-svelte"

  const result = useFetch<number>("/api/n")
  useHead(() => ({ title: `Data ${result.data ?? "none"}` }))
  useSeoMeta(() => ({ description: `seo-${result.data ?? "none"}` }))
</script>

<main>
  <p>Head data: {result.data ?? "none"}</p>
</main>
