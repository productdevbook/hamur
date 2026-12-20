import type { HtmlProps } from "@hamur/adapter-html"
import "../assets/layout.css"

export default function DefaultLayout({ children }: HtmlProps): string {
  return `<section title="ALONE_LAYOUT">${children}</section>`
}
