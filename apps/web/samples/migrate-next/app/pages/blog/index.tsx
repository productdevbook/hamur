import { read, useData } from "@hamur/adapter-react"
import { listPosts } from "#server"

export const reads = { posts: read(listPosts) }

export default function Blog() {
  const { posts } = useData(reads)
  return (
    <ul>
      {posts.map((post) => (
        <li key={post.id}>{post.title}</li>
      ))}
    </ul>
  )
}
