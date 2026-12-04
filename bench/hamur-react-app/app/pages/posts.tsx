import { useData } from "@hamur/adapter-react"

export default function Posts() {
  const posts = useData<{ id: number; title: string; body: string }[]>()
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
