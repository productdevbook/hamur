import { read, type HtmlProps } from "@hamur/adapter-html"
import { getVisit } from "#server"

export const reads = { visit: read(getVisit) }

export default function ShelfLayout({ children }: HtmlProps): string {
  return `<div><header>Shelf</header>${children}</div>`
}
