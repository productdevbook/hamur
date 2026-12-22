import { read, useData } from "@hamur/adapter-react"
import { posts } from "#server"

export const reads = { list: read(posts) }

export default function Posts() {
  const { list } = useData(reads)
  return (
    <main>
      <h1>Posts</h1>
      <ul>
        {list.map((post) => (
          <li key={post.id}>
            <h2>{post.title}</h2>
            <p>{post.body}</p>
          </li>
        ))}
      </ul>
    </main>
  )
}
