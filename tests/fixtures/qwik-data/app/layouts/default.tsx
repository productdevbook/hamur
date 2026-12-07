import { component$ } from "@qwik.dev/core"
import { Link, Outlet, useHead } from "@hamur/adapter-qwik"

export default component$(() => {
  useHead({ meta: [{ name: "layout", content: "default" }] })
  return (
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
  )
})
