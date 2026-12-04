<script lang="ts">
  import { useAsyncData } from "@hamur/adapter-svelte"
  import { k75Hello } from "#server"

  const result = useAsyncData(k75Hello, { name: "world" })
</script>

<main>
  <h1>K75</h1>
  <p>Hello: {result.data?.hello ?? "loading"}</p>
  <button type="button" onclick={() => void result.refresh()}>Refresh</button>
</main>
