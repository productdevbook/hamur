import { Link, useData, useHead } from "@hamur/adapter-html"
import { escapeHtml } from "../../shared/html.ts"
import type { PostSummary } from "../../shared/posts.ts"

export default function Home(): string {
  const posts = useData<PostSummary[]>()
  useHead({ title: "Blog", link: [{ rel: "alternate", type: "application/rss+xml", title: "RSS", href: "/rss.xml" }] })
  const items = posts.map(
    (post) =>
      `<li>${Link({ to: post.path, children: escapeHtml(post.title) })} <time datetime="${escapeHtml(post.date)}">${escapeHtml(post.date)}</time><p>${escapeHtml(post.description)}</p></li>`,
  )
  return `<main>
  <h1>Blog</h1>
  <ul>${items.join("")}</ul>
</main>`
}
