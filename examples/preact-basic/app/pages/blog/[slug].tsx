import { Link, useData, useHead, useRoute } from "@hamur/adapter-preact"
import type { Route } from "./+types/[slug]"

export default function Post() {
  const { params } = useRoute()
  const data = useData<Route.Name>()
  useHead({ title: data.title })
  return (
    <main>
      <h1>{data.title}</h1>
      <p>Slug: {params.slug}</p>
      <p>Loaded at {data.loadedAt}</p>
      <Link to="/">Home</Link>
    </main>
  )
}
