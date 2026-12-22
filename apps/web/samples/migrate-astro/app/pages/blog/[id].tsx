import { Island, useData, useRoute } from "@hamur/adapter-react"
import { param, read, type PageMeta } from "hamur/app"
import { getPost, listPostParams } from "#server"
import LikeButton from "../../islands/LikeButton"

export const meta = { hydrate: "islands" } satisfies PageMeta
export const entries = listPostParams
export const reads = { post: read(getPost, { id: param("id") }) }

export default function Post() {
  const { post } = useData(reads)
  const { path } = useRoute()
  return (
    <article>
      <h1>{post.title}</h1>
      <p>{path}</p>
      <Island component={LikeButton} props={{ postId: post.id }} on="visible" />
    </article>
  )
}
