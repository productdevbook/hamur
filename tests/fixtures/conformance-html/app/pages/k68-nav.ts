import { Link } from "@hamur/adapter-html"

export default function K68Nav(): string {
  return `<main><h1>K68 nav</h1><p>${Link({ to: "/deferred", children: "K68 go deferred" })}</p></main>`
}
