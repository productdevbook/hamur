import { $, component$ } from "@qwik.dev/core"
import { Link, useAsyncData, useHead, useRoute } from "@hamur/adapter-qwik"
import { getPost } from "#server"

export default component$(() => {
  const route = useRoute()
  const slug = String(route.params.slug)
  const post = useAsyncData(
    `post:${slug}`,
    $(() => getPost({ slug })),
  )
  useHead(() => ({ title: post.data?.title ?? "Post" }))
  return (
    <main>
      <h1>{post.data?.title}</h1>
      <p>Slug: {route.params.slug}</p>
      <p>Loaded at {post.data?.loadedAt}</p>
      <Link to="/">Home</Link>
    </main>
  )
})
