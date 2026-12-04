import { Link, useRoute } from "@hamur/adapter-react"

export default function About() {
  const route = useRoute()
  return (
    <main>
      <h1>About</h1>
      <p>Route {route.path}</p>
      <Link to="/" replace>
        Home
      </Link>
    </main>
  )
}
