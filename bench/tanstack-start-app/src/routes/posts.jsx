import { createFileRoute } from "@tanstack/react-router"
import { createServerFn } from "@tanstack/react-start"
import { GET } from "../posts.js"

const getPosts = createServerFn({ method: "GET" }).handler(async () => (await GET()).json())

export const Route = createFileRoute("/posts")({
  loader: () => getPosts(),
  component: Posts,
})

function Posts() {
  const posts = Route.useLoaderData()
  return (
    <main>
      <h1>Posts</h1>
      <ul>
        {posts.map((post) => (
          <li key={post.id}>
            <h2>{post.title}</h2>
            <p>{post.body}</p>
          </li>
        ))}
      </ul>
    </main>
  )
}
