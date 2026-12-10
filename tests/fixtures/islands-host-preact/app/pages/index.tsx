import { Island, Link } from "@hamur/adapter-preact"
import First from "#app/islands/react/Counter"
import Second from "#app/islands/solid/Counter"

export default function Home() {
  return (
    <main>
      <h1>Preact host</h1>
      <Island component={First} props={{ start: 1, label: "React" }} />
      <Island component={Second} props={{ start: 2, label: "Solid" }} />
      <Link to="/visible">Visible</Link>
    </main>
  )
}
