import { Link, useData, useHead } from "@hamur/adapter-react"
import type { PostSummary } from "../../shared/posts.ts"

export default function Home() {
  const posts = useData<PostSummary[]>()
  useHead({ title: "Blog", link: [{ rel: "alternate", type: "application/rss+xml", title: "RSS", href: "/rss.xml" }] })
  return (
    <main>
      <h1>Blog</h1>
      <ul>
        {posts.map((post) => (
          <li key={post.path}>
            <Link to={post.path}>{post.title}</Link> <time dateTime={post.date}>{post.date}</time>
            <p>{post.description}</p>
          </li>
        ))}
      </ul>
    </main>
  )
}
