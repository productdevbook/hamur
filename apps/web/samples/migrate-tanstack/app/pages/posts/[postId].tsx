import { Link, param, read, useData, useHead } from "@hamur/adapter-react"
import { getPost } from "#server"

export const reads = { post: read(getPost, { id: param("postId") }) }

export default function Post() {
  const { post } = useData(reads)
  useHead({ title: post.title })
  return (
    <article>
      <h1>{post.title}</h1>
      <p>{post.body}</p>
      <Link to="/posts">All posts</Link>
    </article>
  )
}
