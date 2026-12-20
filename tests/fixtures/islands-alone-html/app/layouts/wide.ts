import type { HtmlProps } from "@hamur/adapter-html"
import "../assets/wide.css"

export default function WideLayout({ children }: HtmlProps): string {
  return `<section title="ALONE_WIDE">${children}</section>`
}
