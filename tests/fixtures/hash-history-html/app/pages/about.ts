import { Link } from "@hamur/adapter-html"

export default function About(): string {
  return `<h1>About</h1>${Link({ to: "/", children: "Home" })}`
}
