import { Island, useData, useRoute } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import LikeButton from "../../islands/LikeButton"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Post() {
  const { post } = useData<{ post: { slug: string; title: string } }>()
  const { path } = useRoute()
  return (
    <article>
      <h1>{post.title}</h1>
      <p>{path}</p>
      <Island component={LikeButton} props={{ postId: post.slug }} on="visible" />
    </article>
  )
}
