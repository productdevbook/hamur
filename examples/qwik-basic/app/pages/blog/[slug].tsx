import { component$ } from "@qwik.dev/core"
import { Link, useData, useHead, useRoute } from "@hamur/adapter-qwik"
import type { Route } from "./+types/[slug]"

export default component$(() => {
  const route = useRoute()
  const data = useData<Route.LoadData>()
  useHead(() => ({ title: data.value?.title }))
  return (
    <main>
      <h1>{data.value?.title}</h1>
      <p>Slug: {route.params.slug}</p>
      <p>Loaded at {data.value?.loadedAt}</p>
      <Link to="/">Home</Link>
    </main>
  )
})
