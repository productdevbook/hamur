import { Link, useLayout } from "@hamur/adapter-html"
import guest from "../middleware/guest.ts"

export const meta = { middleware: [guest] }

export default function Guest(): string {
  return `<main><h1>Guest page</h1><p>Layout ${String(useLayout().name)}</p>${Link({ to: "/", children: "Home" })}</main>`
}
