<script lang="ts">
  import { useFetch } from "@hamur/adapter-svelte"

  const result = useFetch<{ cookie: string | null }>("/api/whoami")
</script>

<main>
  <h1>Cookie: {result.data?.cookie ?? "none"}</h1>
</main>
