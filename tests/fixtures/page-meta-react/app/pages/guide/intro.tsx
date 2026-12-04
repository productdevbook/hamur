import { Link, useRoute } from "@hamur/adapter-react"

export const meta = { section: "guide" }

export default function Intro() {
  const route = useRoute()
  return (
    <main>
      <h1>Guide intro</h1>
      <p id="meta">{JSON.stringify(route.meta)}</p>
      <Link to="/">Home</Link>
    </main>
  )
}
