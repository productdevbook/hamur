import { Link, useAsyncData, useHead } from "@hamur/adapter-html"
import { ContentRenderer } from "@hamur/content/html"
import { withBase } from "hamur/app"
import { getHome } from "#server"
import { escapeHtml } from "../../shared/html.ts"

export default function Home(): string {
  const { data } = useAsyncData(getHome)
  const page = data?.page ?? null
  const posts = data?.posts ?? []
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
