import { param, read, useAsyncData, useData } from "@hamur/adapter-react"
import { getPost } from "#server"

export const reads = { post: read(getPost, { id: param("id") }) }

export default function Post() {
  const { post } = useData(reads)
  return (
    <article>
      <h1>{post.title}</h1>
      <p>{post.body}</p>
      <PostTools id={post.id} />
    </article>
  )
}

function PostTools({ id }: { id: string }) {
  const { pending, refresh } = useAsyncData(getPost, { id })
  return (
    <button type="button" disabled={pending} onClick={() => void refresh()}>
      Reload the post
    </button>
  )
}
