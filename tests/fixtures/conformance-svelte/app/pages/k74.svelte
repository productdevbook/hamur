<script lang="ts">
  import { useAsyncData } from "@hamur/adapter-svelte"
  import { k74Greet } from "#server"

  const result = useAsyncData(k74Greet, { name: "k74" })
</script>

<main>
  <h1>K74</h1>
  <p>Greeting: {result.data?.greeting ?? "loading"}</p>
</main>
