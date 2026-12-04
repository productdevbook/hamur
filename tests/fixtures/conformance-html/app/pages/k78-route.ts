import { Link } from "@hamur/adapter-html"
import k78auth from "../middleware/k78auth.ts"

export const meta = { middleware: [k78auth] }

export default function K78Route(): string {
  return `<main><h1>K78 route page</h1><p>${Link({ to: "/k78", children: "K78 hub" })}</p></main>`
}
