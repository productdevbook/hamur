import { Link } from "@hamur/adapter-html"

export const meta = { scripts: false }

export default function ScriptFree(): string {
  return `<main><h1>Script free</h1>${Link({ to: "/about", children: "About" })}</main>`
}
