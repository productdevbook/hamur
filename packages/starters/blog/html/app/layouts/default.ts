import { Link } from "@hamur/adapter-html"
import type { HtmlProps } from "@hamur/adapter-html"

export default function DefaultLayout({ children }: HtmlProps): string {
  return `<div>
  <header>
    <nav>${Link({ to: "/", children: "{{name}}" })} <a href="/rss.xml">RSS</a></nav>
  </header>
  ${children}
</div>`
}
