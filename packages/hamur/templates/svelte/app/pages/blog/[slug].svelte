<script lang="ts">
  import { Link, useAsyncData, useHead, useRoute } from "@hamur/adapter-svelte"
  import { getPost } from "#server"

  const route = useRoute()
  const post = useAsyncData(getPost, () => ({ slug: String(route.params.slug) }))
  useHead(() => ({ title: post.data?.title ?? "Post" }))
</script>

<main>
  <h1>{post.data?.title}</h1>
  <p>Slug: {route.params.slug}</p>
  <p>Loaded at {post.data?.loadedAt}</p>
  <Link to="/">Home</Link>
</main>
