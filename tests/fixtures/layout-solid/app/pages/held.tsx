import { Link, useLayout } from "@hamur/adapter-solid"
import hold from "../middleware/hold.ts"

export const meta = { middleware: [hold] }

export default function Held() {
  const layout = useLayout()
  return (
    <main>
      <h1>Held page</h1>
      <p>Layout {String(layout().name)}</p>
      <Link to="/">Home</Link>
    </main>
  )
}
