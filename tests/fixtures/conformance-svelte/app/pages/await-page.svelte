<script lang="ts">
  import { useFetch } from "@hamur/adapter-svelte"

  const result = useFetch<{ text: string }>("/api/await")
</script>

<main>
  <h1>{result.data?.text ?? "Waiting"}</h1>
</main>
