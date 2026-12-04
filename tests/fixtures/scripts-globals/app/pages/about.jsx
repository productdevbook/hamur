import { Link } from "@hamur/adapter-react"
import { useScripts } from "@hamur/scripts/react"

export default function About() {
  const { support } = useScripts()
  return (
    <main>
      <h1>About</h1>
      <p>{`support: ${support?.status ?? "none"}`}</p>
      <Link to="/">Home</Link>
    </main>
  )
}
