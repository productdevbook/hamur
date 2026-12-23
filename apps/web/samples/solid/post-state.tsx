import { param, read, useData, useHead, useState } from "@hamur/adapter-solid"
import { getPost } from "#server"

export const reads = { post: read(getPost, { slug: param("slug") }) }

export default function Post() {
  const data = useData(reads)
  const [likes, setLikes] = useState("likes", 0)
  useHead(() => ({ title: data().post.title }))
  return (
    <article>
      <h1>{data().post.title}</h1>
      <button type="button" onClick={() => setLikes(likes() + 1)}>
        {likes()} likes
      </button>
    </article>
  )
}
