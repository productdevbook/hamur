<script lang="ts">
  import { useFetch } from "@hamur/adapter-svelte"

  const result = useFetch<{ ok: boolean }>("/api/k37")
</script>

<main>
  <h1>OK: {result.data?.ok ?? "loading"}</h1>
</main>
