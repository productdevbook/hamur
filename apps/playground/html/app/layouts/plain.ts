import type { HtmlProps } from "@hamur/adapter-html"

export default function PlainLayout({ children }: HtmlProps): string {
  return `<div><header>Plain layout</header>${children}</div>`
}
