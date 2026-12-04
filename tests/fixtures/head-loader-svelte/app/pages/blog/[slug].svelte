<script lang="ts">
  import { Link, useData, useServerSeoMeta } from "@hamur/adapter-svelte"

  const data = useData<{ title: string }>()
  useServerSeoMeta(() => ({ ogTitle: `srv-og-${data.value.title}` }))
</script>

<main>
  <h1>{data.value.title}</h1>
  <Link to="/blog/a">Post a</Link>
  <Link to="/blog/b">Post b</Link>
</main>
