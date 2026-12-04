import { Link, useData } from "@hamur/adapter-html"

interface TodoPage {
  items: Array<{ id: number; title: string }>
  nextCursor: string | null
}

const escape = (value: unknown) => String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

export default function Todos(): string {
  const { items, nextCursor } = useData<TodoPage>()
  const rows = items.map((todo) => `<li>${escape(todo.title)}</li>`).join("")
  const more = nextCursor
    ? Link({ to: `/todos?cursor=${nextCursor}`, children: "Next page" })
    : "<p>That is every todo.</p>"
  return `<main><ul>${rows}</ul>${more}</main>`
}
