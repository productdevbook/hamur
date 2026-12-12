import { Link } from "@hamur/adapter-html"

export default function K66Nav(): string {
  return `<main><h1>K66 nav</h1><p>${Link({ to: "/slow", children: "K66 go slow" })}</p><p>${Link({ to: "/k66-brief", prefetch: false, children: "K66 go brief" })}</p><p>${Link({ to: "/about", children: "K66 go about" })}</p></main>`
}
