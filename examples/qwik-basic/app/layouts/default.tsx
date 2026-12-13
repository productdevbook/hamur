import { component$ } from "@qwik.dev/core"
import { Link, Outlet, useHead } from "@hamur/adapter-qwik"

export default component$(() => {
  useHead({ htmlAttrs: { lang: "en" } })
  return (
    <div>
      <header>
        <nav>
          <Link to="/">Home</Link> <Link to="/about">About</Link> <Link to="/blog/hello">Blog</Link>
        </nav>
      </header>
      <Outlet />
    </div>
  )
})
