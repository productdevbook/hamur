import { Link } from "@hamur/adapter-react"
import Card from "../components/Card.tsx"
import "../styles/page.css"

export default function Full() {
  return (
    <main>
      <h1>Full</h1>
      <Card id="page-card" />
      <Link to="/terms">Terms</Link>
    </main>
  )
}
