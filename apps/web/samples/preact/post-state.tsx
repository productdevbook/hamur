import { param, read, useData, useHead, useState } from "@hamur/adapter-preact"
import { getPost } from "#server"

export const reads = { post: read(getPost, { slug: param("slug") }) }

export default function Post() {
  const { post } = useData(reads)
  const [likes, setLikes] = useState("likes", 0)
  useHead({ title: post.title })
  return (
    <article>
      <h1>{post.title}</h1>
      <button type="button" onClick={() => setLikes(likes + 1)}>
        {likes} likes
      </button>
    </article>
  )
}
