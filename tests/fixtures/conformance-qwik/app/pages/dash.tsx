import { component$ } from "@qwik.dev/core"
import { Outlet } from "@hamur/adapter-qwik"

export default component$(() => (
  <section>
    <nav>K61 dash nav</nav>
    <Outlet />
  </section>
))
