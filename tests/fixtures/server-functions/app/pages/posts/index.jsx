import { Link, useData } from "@hamur/adapter-react"

export default function Posts() {
  const { titles } = useData()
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
