import { Link, Outlet } from "@hamur/adapter-react"
import { useState } from "react"

export default function App() {
  const [count, setCount] = useState(0)
  return (
    <div className="root">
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
