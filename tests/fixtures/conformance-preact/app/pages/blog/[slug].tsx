import { Link, useData, useFetch } from "@hamur/adapter-preact"

export default function Post() {
  const { post } = useData<{ post: string }>()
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
