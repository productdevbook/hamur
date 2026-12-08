import { component$ } from "@qwik.dev/core"
import { Link, Outlet } from "@hamur/adapter-qwik"

export default component$(() => (
  <div>
    <header>
      <nav>
        <Link to="/">Home</Link> <Link to="/about">About</Link> <Link to="/blog/hello">Blog</Link>
      </nav>
    </header>
    <Outlet />
  </div>
))
