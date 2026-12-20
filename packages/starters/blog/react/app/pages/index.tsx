import { Link, useAsyncData, useHead } from "@hamur/adapter-react"
import { getPosts } from "#server"

export default function Home() {
  const { data: posts = [] } = useAsyncData(getPosts)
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
