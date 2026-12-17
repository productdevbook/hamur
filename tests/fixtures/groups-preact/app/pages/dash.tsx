import { Link, Outlet } from "@hamur/adapter-preact"

export default function Dash() {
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
      <Outlet name="nope" />
    </section>
  )
}
