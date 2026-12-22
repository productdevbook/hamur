import { Link, param, read, searchParam, useData } from "@hamur/adapter-preact"
import { getPost } from "#server"

export const meta = { layout: "section" }

export const reads = { post: read(getPost, { id: param("id"), view: searchParam("view") }) }

export default function Article() {
  const { post } = useData(reads)
  return (
    <main>
      <h1>{post.title}</h1>
      <p>{`View: ${post.view}`}</p>
      <Link to="/articles/two">Next</Link>
      <Link to="/articles/two?view=full">Full</Link>
      <Link to="/articles/gone">Gone</Link>
      <Link to="/articles/away">Away</Link>
    </main>
  )
}
