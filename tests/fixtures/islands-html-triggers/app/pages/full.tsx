import { Link, useRoute } from "@hamur/adapter-react"

export default function Full() {
  const route = useRoute()
  return (
    <main>
      <h1>full {route.path}</h1>
      <Link to="/load">load</Link>
    </main>
  )
}
