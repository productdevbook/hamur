import { defineLazyHydrationComponent } from "@hamur/adapter-react"

const Comments = defineLazyHydrationComponent("visible", () => import("./Comments.tsx"), { rootMargin: "200px" })

export default function Post() {
  return (
    <article>
      <h1>A long post</h1>
      <Comments postId="42" />
    </article>
  )
}
