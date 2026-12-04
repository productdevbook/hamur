import { Link } from "@tanstack/react-router"
import { useState } from "react"

export default function Header() {
  const [count, setCount] = useState(0)
  return (
    <header>
      <nav>
        <Link to="/">Home</Link> <Link to="/posts">Posts</Link>
      </nav>
      <button type="button" onClick={() => setCount(count + 1)}>
        Layout count {count}
      </button>
    </header>
  )
}
