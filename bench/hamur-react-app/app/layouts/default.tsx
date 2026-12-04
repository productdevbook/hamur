import { useState, type ReactNode } from "react"
import { Link } from "@hamur/adapter-react"

export default function DefaultLayout({ children }: { children?: ReactNode }) {
  const [count, setCount] = useState(0)
  return (
    <div>
      <header>
        <nav>
          <Link to="/">Home</Link> <Link to="/posts">Posts</Link>
        </nav>
        <button type="button" onClick={() => setCount(count + 1)}>
          Layout count {count}
        </button>
      </header>
      {children}
    </div>
  )
}
