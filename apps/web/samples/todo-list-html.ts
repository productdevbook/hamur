import { Link, read, searchParam, useData } from "@hamur/adapter-html"
import { pageTodos } from "#server"

export const reads = { page: read(pageTodos, { cursor: searchParam("cursor"), limit: 10 }) }

const escape = (value: unknown) => String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

export default function Todos(): string {
  const { items, nextCursor } = useData(reads).page
  const rows = items.map((todo) => `<li>${escape(todo.title)}</li>`).join("")
  const more = nextCursor
    ? Link({ to: `/todos?cursor=${nextCursor}`, children: "Next page" })
    : "<p>That is every todo.</p>"
  return `<main><ul>${rows}</ul>${more}</main>`
}
