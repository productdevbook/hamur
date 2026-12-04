import { Link, useAsyncData } from "@hamur/adapter-react"
import { listPosts } from "#server"

export default function Posts() {
  const { data: posts = [] } = useAsyncData(listPosts)
  return (
    <ul>
      {posts.map((post) => (
        <li key={post.id}>
          <Link to={`/posts/${post.id}`}>{post.title}</Link>
        </li>
      ))}
    </ul>
  )
}
