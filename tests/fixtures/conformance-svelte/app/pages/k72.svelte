<script lang="ts">
  import { Link, useAsyncData, useRoute } from "@hamur/adapter-svelte"
  import { k72Item } from "#server"

  const route = useRoute()
  const result = useAsyncData(k72Item, () => ({ id: String(route.query.id ?? "a") }))
</script>

<main>
  <h1>K72</h1>
  <p>Item: {result.data?.id ?? "loading"}</p>
  <Link to="/k72?id=b">Item b</Link>
  <Link to="/k73">Go away</Link>
</main>
