import { component$ } from "@qwik.dev/core"
import { Link, Outlet } from "@hamur/adapter-qwik"

export default component$(() => (
  <div data-layout="default">
    <nav>
      <Link to="/" id="home-link">
        Home
      </Link>
      <Link to="/other" id="other-link">
        Other
      </Link>
    </nav>
    <Outlet />
  </div>
))
