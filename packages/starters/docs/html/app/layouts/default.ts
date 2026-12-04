import { Link } from "@hamur/adapter-html"
import type { HtmlProps } from "@hamur/adapter-html"

export default function DefaultLayout({ children }: HtmlProps): string {
  return `<div>
  <header>${Link({ to: "/", children: "{{name}}" })}</header>
  ${children}
</div>`
}
