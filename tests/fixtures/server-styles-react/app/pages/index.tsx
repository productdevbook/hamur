import { Link, ServerIsland } from "@hamur/adapter-react"
import Note from "../components/Note.server.tsx"

export default function Home() {
  return (
    <main>
      <h1>Home</h1>
      <Note />
      <ServerIsland name="Cart" fallback={<p id="cart-fallback">Loading the cart</p>} />
      <Link to="/other">Other</Link>
    </main>
  )
}
