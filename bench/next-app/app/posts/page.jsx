import { GET } from "../api/posts/route.js"

export const dynamic = "force-dynamic"

export default async function Posts() {
  const posts = await (await GET()).json()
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
