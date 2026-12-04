import { Link } from "@hamur/adapter-preact"

export const meta = { layout: "counter" }

export default function Quick() {
  return (
    <main>
      <h1>Quick page</h1>
      <Link to="/slow">Slow</Link>
      <Link to="/brisk">Brisk</Link>
    </main>
  )
}
