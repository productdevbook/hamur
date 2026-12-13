import { component$ } from "@qwik.dev/core"
import { Link, Outlet } from "@hamur/adapter-qwik"

export default component$(() => (
  <div>
    <nav>
      <Link to="/" id="home-link">
        Home
      </Link>
      <Link to="/about" id="about-link">
        About
      </Link>
      <Link to="/contact" id="contact-link">
        Contact
      </Link>
    </nav>
    <Outlet />
  </div>
))
