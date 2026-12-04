import { Link, useRoute } from "@hamur/adapter-html"

export default function About(): string {
  const route = useRoute()
  return `<main>
  <h1>About</h1>
  <p>Route: ${route.path}</p>
  <nav>${Link({ to: "/", children: "Home" })}</nav>
</main>`
}
