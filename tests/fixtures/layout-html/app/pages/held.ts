import { Link, useLayout } from "@hamur/adapter-html"
import hold from "../middleware/hold.ts"

export const meta = { middleware: [hold] }

export default function Held(): string {
  return `<main><h1>Held page</h1><p>Layout ${String(useLayout().name)}</p>${Link({ to: "/", children: "Home" })}</main>`
}
