import { Link, useData, read } from "@hamur/adapter-react"
import { listPosts } from "#server"

export const reads = { titles: read(listPosts) }

export default function Posts() {
  const { titles } = useData(reads)
  return (
    <main>
      <h1>Posts</h1>
      <ul>
        {titles.map((title) => (
          <li key={title}>{title}</li>
        ))}
      </ul>
      <Link to="/posts/new">New post</Link>
    </main>
  )
}
