<script module lang="ts">
  import { loadBlogSlug } from "#server"
  import { param, read } from "@hamur/adapter-svelte"

  export const reads = { post: read(loadBlogSlug, { slug: param("slug") }) }
</script>

<script lang="ts">
  import { Link, useData, useRoute } from "@hamur/adapter-svelte"

  const route = useRoute()
  const data = useData(reads)
</script>

<main>
  <h1>Post {route.params.slug}</h1>
  <p>Route: {route.path}</p>
  <p>Data: {data.value.post.title} at {data.value.post.at}</p>
  <nav>
    <Link to="/">Home</Link>
  </nav>
</main>
