import { Link, useRoute } from "@hamur/adapter-react"

export default function About() {
  const route = useRoute()
  return (
    <main>
      <h1>About</h1>
      <p>{`Path ${route.path}`}</p>
      <p>{`Mask ${route.mask ?? "none"}`}</p>
      <Link to="/">Home</Link>
    </main>
  )
}
