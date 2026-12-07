import { component$ } from "@qwik.dev/core"
import { Link, Outlet } from "@hamur/adapter-qwik"

export default component$(() => (
  <section>
    <h1>Dash</h1>
    <nav>
      <Link to="/dash/a">Dash A</Link>
    </nav>
    <div id="main">
      <Outlet />
    </div>
    <aside id="team">
      <Outlet name="team" context={{ label: "from dash" }} />
    </aside>
    <Outlet name="nope" />
  </section>
))
