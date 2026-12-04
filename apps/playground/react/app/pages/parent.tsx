import { Link, Outlet } from "@hamur/adapter-react"

export default function Parent() {
  return (
    <main>
      <h1>Parent</h1>
      <nav>
        <Link to="/">Home</Link> <Link to="/parent/child">Child</Link>
      </nav>
      <Outlet />
    </main>
  )
}
