import { Link, useRoute } from "@hamur/adapter-react"

export default function CraftPost() {
  const route = useRoute()
  return (
    <main>
      <h1>{`Craft ${String(route.params.slug)}`}</h1>
      <p>{`Path ${route.path}`}</p>
      <p>{`Mask ${route.mask ?? "none"}`}</p>
      <Link to="/">Home</Link>
    </main>
  )
}
