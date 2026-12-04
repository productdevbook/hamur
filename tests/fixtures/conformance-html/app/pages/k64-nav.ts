import { Link } from "@hamur/adapter-html"

export default function K64Nav(): string {
  return `<main><h1>K64 nav</h1><p>${Link({ to: "/k64-fade", children: "K64 go fade" })}</p><p>${Link({ to: "/k64-vt", children: "K64 go view transition" })}</p><p>${Link({ to: "/about", children: "K64 go about" })}</p></main>`
}
