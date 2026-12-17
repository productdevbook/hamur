import { Link, Outlet, useLayoutSegments } from "@hamur/adapter-solid"

export default function Dash() {
  const team = useLayoutSegments("team")
  return (
    <section>
      <h1>Dash</h1>
      <nav>
        <Link to="/dash/a">Open A</Link>
        <Link to="/dash/settings">Open Settings</Link>
        <Link to="/dash/broken">Open Broken</Link>
        <Link to="/dash/slow">Open Slow</Link>
      </nav>
      <div id="main">
        <Outlet />
      </div>
      <aside id="team">
        <Outlet name="team" />
      </aside>
      <p>{`Team path: ${team().join("/") || "none"}`}</p>
      <Outlet name="nope" />
    </section>
  )
}
