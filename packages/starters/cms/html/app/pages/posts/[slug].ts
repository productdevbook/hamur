import { Link } from "@hamur/adapter-html"
import { ContentRenderer, useContentPage } from "@hamur/content/html"
import { escapeHtml } from "../../../shared/html.ts"

export default function Post(): string {
  const post = useContentPage("posts")
  return `<main>
  <article>${post ? `<h1>${escapeHtml(post.title ?? "")}</h1>${ContentRenderer({ value: post })}` : ""}</article>
  ${Link({ to: "/", children: "All posts" })}
</main>`
}
