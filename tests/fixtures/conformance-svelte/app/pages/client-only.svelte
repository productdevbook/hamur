<script lang="ts">
  import { useFetch } from "@hamur/adapter-svelte"

  const result = useFetch<number>("/api/n", { server: false })
</script>

<main>
  <p>ClientOnly: {result.status} {result.data ?? "none"}</p>
</main>
