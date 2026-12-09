import { component$ } from "@qwik.dev/core"
import { Link, useData, useFetch } from "@hamur/adapter-qwik"

export default component$(() => {
  const data = useData<{ post: string }>()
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
