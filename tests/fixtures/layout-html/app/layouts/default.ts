import type { HtmlProps } from "@hamur/adapter-html"

export default function DefaultLayout({ children }: HtmlProps): string {
  return `<div><header>Default layout</header>${children}</div>`
}
