import { Link, param, read, useData, useFetch } from "@hamur/adapter-solid"
import { loadBlogSlug } from "#server"

export const reads = { blogSlug: read(loadBlogSlug, { slug: param("slug") }) }

export default function Post() {
  const loaded = useData(reads)
  const data = () => loaded().blogSlug
  const echo = useFetch<{ echo: string }>(() => `/api/echo/${data().post}`)
  return (
    <main>
      <h1>Post: {data().post}</h1>
      <p>Echo: {echo.data()?.echo ?? "loading"}</p>
      <Link to="/blog/b">Blog b</Link>
      <Link to={{ name: "blog-slug", params: { slug: "c" } }}>Blog c</Link>
    </main>
  )
}
