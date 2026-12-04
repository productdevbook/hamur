import { Link, useLayout } from "@hamur/adapter-solid"
import guest from "../middleware/guest.ts"

export const meta = { middleware: [guest] }

export default function Guest() {
  const layout = useLayout()
  return (
    <main>
      <h1>Guest page</h1>
      <p>Layout {String(layout().name)}</p>
      <Link to="/">Home</Link>
    </main>
  )
}
