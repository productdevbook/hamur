import { Link, useData, useHead } from "@hamur/adapter-html"
import type { PageEntry } from "@hamur/content"
import { ContentRenderer } from "@hamur/content/html"
import { withBase } from "hamur/app"
import { escapeHtml } from "../../shared/html.ts"
import type { PostSummary } from "../../shared/posts.ts"

export default function Home(): string {
  const { page, posts } = useData<{ page: PageEntry | null; posts: PostSummary[] }>()
  const title = page?.title ?? "{{name}}"
  const href = withBase("/feed.xml", import.meta.env.BASE_URL)
  useHead({ title, link: [{ rel: "alternate", type: "application/rss+xml", title: "RSS", href }] })
  const items = posts.map(
    (post) =>
      `<li>${Link({ to: post.path, children: escapeHtml(post.title) })} ${post.date ? `<time datetime="${escapeHtml(post.date)}">${escapeHtml(post.date)}</time>` : ""}<p>${escapeHtml(post.description)}</p></li>`,
  )
  return `<main>
  <h1>${escapeHtml(title)}</h1>
  ${page ? ContentRenderer({ value: page }) : ""}
  ${items.length ? `<h2>Posts</h2><ul>${items.join("")}</ul>` : ""}
</main>`
}
