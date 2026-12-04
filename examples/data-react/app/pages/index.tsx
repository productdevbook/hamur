import { Link } from "@hamur/adapter-react"

export default function Home() {
  return (
    <main>
      <h1>data-react</h1>
      <ul>
        <li>
          <Link to="/tanstack-query">TanStack Query</Link>
        </li>
        <li>
          <Link to="/swr">SWR</Link>
        </li>
        <li>
          <Link to="/zustand">zustand</Link>
        </li>
      </ul>
    </main>
  )
}
