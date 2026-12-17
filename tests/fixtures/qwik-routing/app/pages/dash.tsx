import { component$ } from "@qwik.dev/core"
import { Link, Outlet, useLayoutSegment, useLayoutSegments, useRoute } from "@hamur/adapter-qwik"

export default component$(() => {
  const route = useRoute()
  const team = useLayoutSegments("team")
  const first = useLayoutSegment("team")
  return (
    <section>
      <h1>Dash</h1>
      <nav>
        <Link to="/dash/a">Dash A</Link>
        <Link to="/dash/broken">Open Broken</Link>
        <Link to="/dash/slow">Open Slow</Link>
      </nav>
      <div id="main">
        <Outlet />
      </div>
      <aside id="team">
        <Outlet name="team" context={{ label: "from dash", path: route.path }} />
      </aside>
      <p>{`Team path: ${team.value.join("/") || "none"}, first ${first.value}`}</p>
      <Outlet name="nope" />
    </section>
  )
})
