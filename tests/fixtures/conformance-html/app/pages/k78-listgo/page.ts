import { Link } from "@hamur/adapter-html"

export default function K78ListgoPage(): string {
  return `<main><h1>K78 list redirect page</h1><p>${Link({ to: "/k78", children: "K78 hub" })}</p></main>`
}
