<script lang="ts">
  import { useLazyFetch } from "@hamur/adapter-svelte"

  const result = useLazyFetch<{ v: string }>("/api/slow")
</script>

<main>
  <p>Lazy fetch: {result.status} pending={result.pending} {result.data?.v ?? "none"}</p>
</main>
