<script lang="ts">
  import { useAsyncData } from "@hamur/adapter-svelte"

  const result = useAsyncData("k35", async (): Promise<string> => {
    throw new Error("k35-secret")
  })
  const failure = $derived(result.error as { message?: string; status?: number } | undefined)
</script>

<main>
  <h1>Async error</h1>
  <p>Error: {failure?.message} ({failure?.status})</p>
</main>
