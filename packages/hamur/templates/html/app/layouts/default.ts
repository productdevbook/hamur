import { Link } from "@hamur/adapter-html"
import type { HtmlProps } from "@hamur/adapter-html"

export default function DefaultLayout({ children }: HtmlProps): string {
  return `<div>
  <header>
    <nav>${Link({ to: "/", children: "Home" })} ${Link({ to: "/about", children: "About" })} ${Link({ to: "/blog/hello", children: "Blog" })}</nav>
  </header>
  ${children}
</div>`
}
