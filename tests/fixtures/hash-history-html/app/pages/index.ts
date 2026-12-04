import { Link } from "@hamur/adapter-html"

export default function Home(): string {
  return `<h1>Home</h1>${Link({ to: "/about", children: "About" })}`
}
