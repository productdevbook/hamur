<script module lang="ts">
  import { param, read } from "@hamur/adapter-svelte"
  import { getPost } from "#server"

  export const reads = { post: read(getPost, { slug: param("slug") }) }
</script>

<script lang="ts">
  import { Link, useData, useHead, useRoute } from "@hamur/adapter-svelte"

  const route = useRoute()
  const data = useData(reads)
  useHead(() => ({ title: data.value.post.title }))
</script>

<main>
  <h1>{data.value.post.title}</h1>
  <p>Slug: {route.params.slug}</p>
  <p>Loaded at {data.value.post.loadedAt}</p>
  <Link to="/">Home</Link>
</main>
