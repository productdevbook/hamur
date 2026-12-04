<script lang="ts">
  import { useRoute } from "@hamur/adapter-svelte"

  const route = useRoute()
</script>

<h2>Child</h2>
<p>Matched: {route.matched.map((match) => `${match.name}:${match.path}`).join(",")}</p>
<pre>{JSON.stringify(route.matched)}</pre>
