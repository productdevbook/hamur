import { Link } from "@hamur/adapter-html"

export default function Home(): string {
  return `<main><h1>Home</h1>${Link({ to: "/moved", children: "Moved" })} ${Link({ to: "/local", children: "Local" })}</main>`
}
