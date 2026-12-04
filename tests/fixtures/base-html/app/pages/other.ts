import { Link } from "@hamur/adapter-html"

export default function Other(): string {
  return `<h1>Other</h1>${Link({ to: "/", children: "Home" })}`
}
