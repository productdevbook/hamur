import { Link } from "@hamur/adapter-html"

export default function Home(): string {
  return `<main><h1>Home</h1>${Link({ to: "/terms", children: "Terms" })}${Link({ to: "/docs/a", children: "Doc a" })}${Link({ to: "/docs/b", children: "Doc b" })}${Link({ to: "/disk", children: "Disk" })}</main>`
}
