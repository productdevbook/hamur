import { Link } from "@hamur/adapter-react"

export default function Home() {
  return (
    <main>
      <h1>from-react-router</h1>
      <Link to="/contacts/ada">Ada Lovelace</Link>
    </main>
  )
}
