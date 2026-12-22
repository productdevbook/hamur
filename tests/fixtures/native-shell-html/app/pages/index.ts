import { Link } from "@hamur/adapter-html"

export default function Home(): string {
  return `<h1>Home</h1>${Link({ to: "/posts/1", prefetch: false, children: "First" })}`
}
