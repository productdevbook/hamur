import { Link, useRoute } from "@hamur/adapter-react"

export default function New() {
  const route = useRoute()
  return (
    <main>
      <h1>{`New ${String(route.params.x)}`}</h1>
      <p>{`Path ${route.path}`}</p>
      <p>{`Mask ${route.mask ?? "none"}`}</p>
      <Link to="/">Home</Link>
    </main>
  )
}
