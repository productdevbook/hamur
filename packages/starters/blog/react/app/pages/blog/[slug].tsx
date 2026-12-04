import { Link } from "@hamur/adapter-react"
import { ContentRenderer, useContentPage } from "@hamur/content/react"

export default function Post() {
  const post = useContentPage("blog")
  return (
    <main>
      <article>
        <ContentRenderer value={post} />
      </article>
      <Link to="/">All posts</Link>
    </main>
  )
}
