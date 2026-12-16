import { Link } from "@hamur/adapter-react"
import Note from "../components/Note.server.tsx"

export default function Other() {
  return (
    <main>
      <h1>Other</h1>
      <Note />
      <Link to="/">Home</Link>
    </main>
  )
}
