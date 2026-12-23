import { component$, useComputed$ } from "@qwik.dev/core"
import { Link, param, read, useData, useFetch } from "@hamur/adapter-qwik"
import { loadBlogSlug } from "#server"

export const reads = { blogSlug: read(loadBlogSlug, { slug: param("slug") }) }

export default component$(() => {
  const loaded = useData(reads)
  const data = useComputed$(() => loaded.value.blogSlug)
  const echo = useFetch<{ echo: string }>(`/api/echo/${data.value.post}`)
  return (
    <main>
      <h1>{`Post: ${data.value.post}`}</h1>
      <p>{`Echo: ${echo.data?.echo ?? "loading"}`}</p>
      <Link to="/blog/b">Blog b</Link>
      <Link to={{ name: "blog-slug", params: { slug: "c" } }}>Blog c</Link>
    </main>
  )
})
