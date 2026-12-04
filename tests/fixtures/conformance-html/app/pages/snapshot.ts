import { Link } from "@hamur/adapter-html"

export default function Snapshot(): string {
  return `<section><h1>Snapshot</h1><textarea name="snapshot-note"></textarea><p>${Link({ to: "/about", children: "Leave snapshot" })}</p></section>`
}
