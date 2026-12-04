import { Link, useData, useHead } from "@hamur/adapter-react"

export default function Post() {
  const { post } = useData<{ post: { id: string; title: string; body: string } }>()
  useHead({ title: post.title })
  return (
    <article>
      <h1>{post.title}</h1>
      <p>{post.body}</p>
      <Link to="/posts">All posts</Link>
    </article>
  )
}
