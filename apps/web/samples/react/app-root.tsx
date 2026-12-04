import { Link, Outlet } from "@hamur/adapter-react"
import { useState } from "react"

export default function App() {
  const [count, setCount] = useState(0)
  return (
    <div>
      <button type="button" onClick={() => setCount(count + 1)}>
        Clicked {count}
      </button>
      <nav>
        <Link to="/">Home</Link> <Link to="/about">About</Link>
      </nav>
      <Outlet />
    </div>
  )
}
