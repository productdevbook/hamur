import { Link, useData, useHead, useRoute } from "@hamur/adapter-preact"

export default function Post() {
  const { params } = useRoute()
  const data = useData<{ title: string; loadedAt: string }>()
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
