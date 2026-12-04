import { Link, useRoute } from "@hamur/adapter-react"

export default function Home() {
  const route = useRoute()
  return (
    <main>
      <h1>Home</h1>
      <p>Route {route.path}</p>
      <Link to="/about">About</Link>
    </main>
  )
}
