<script lang="ts">
  import { useAsyncData } from "@hamur/adapter-svelte"
  import { k73GoAway } from "#server"

  const result = useAsyncData(k73GoAway)
</script>

<main>
  <h1>K73</h1>
  <p>Data: {result.data ?? "none"}</p>
</main>
