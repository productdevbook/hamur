import { useAsyncData } from "@hamur/adapter-react"
import { listPosts } from "../../../server/index.ts"

export default function Blog() {
  const { data: posts = [] } = useAsyncData(listPosts)
  return (
    <ul>
      {posts.map((post) => (
        <li key={post.slug}>{post.title}</li>
      ))}
    </ul>
  )
}
