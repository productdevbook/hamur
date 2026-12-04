import { Link } from "@hamur/adapter-html"
import { ContentRenderer, useContentPage } from "@hamur/content/html"

export default function Post(): string {
  const post = useContentPage("blog")
  return `<main>
  <article>${post ? ContentRenderer({ value: post }) : ""}</article>
  ${Link({ to: "/", children: "All posts" })}
</main>`
}
