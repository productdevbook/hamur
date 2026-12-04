<script lang="ts">
  import { useFetch } from "@hamur/adapter-svelte"

  const result = useFetch<{ v: string }>("/api/slow", { lazy: true })
</script>

<main>
  <p>Lazy: {result.status} {result.data?.v ?? "none"}</p>
</main>
