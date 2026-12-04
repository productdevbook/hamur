import { Link, useData, useFetch } from "@hamur/adapter-solid"

export default function Post() {
  const data = useData<{ post: string }>()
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
