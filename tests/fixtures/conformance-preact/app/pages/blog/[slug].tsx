import { Link, param, read, useData, useFetch } from "@hamur/adapter-preact"
import { loadBlogSlug } from "#server"

export const reads = { blogSlug: read(loadBlogSlug, { slug: param("slug") }) }

export default function Post() {
  const { post } = useData(reads).blogSlug
  const { data } = useFetch<{ echo: string }>(() => `/api/echo/${post}`)
  return (
    <main>
      <h1>{`Post: ${post}`}</h1>
      <p>{`Echo: ${data?.echo ?? "loading"}`}</p>
      <Link to="/blog/b">Blog b</Link>
      <Link to={{ name: "blog-slug", params: { slug: "c" } }}>Blog c</Link>
    </main>
  )
}
