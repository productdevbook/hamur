import { Link } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import { useState } from "react"

export const meta = { hydrate: "full" } satisfies PageMeta

export default function Editor() {
  const [count, setCount] = useState(0)
  return (
    <main>
      <h1>Editor APP_HYDRATE_EDITOR</h1>
      <button type="button" id="edits" onClick={() => setCount(count + 1)}>{`Edits ${count}`}</button>
      <Link to="/docs/live">Live</Link>
      <Link to="/text">Text</Link>
    </main>
  )
}
