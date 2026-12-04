import { Link, Outlet } from "@hamur/adapter-preact"
import { useState } from "preact/hooks"

export default function App() {
  const [count, setCount] = useState(0)
  return (
    <div class="root">
      <p>
        <button type="button" onClick={() => setCount(count + 1)}>
          App root count {count}
        </button>
      </p>
      <nav>
        <Link to="/">Home</Link> <Link to="/about">About</Link>
      </nav>
      <Outlet />
    </div>
  )
}
