import { component$ } from "@qwik.dev/core"
import { Link, Outlet } from "@hamur/adapter-qwik"

export default component$(() => (
  <section id="feed">
    <h1>Feed</h1>
    <Link to="/feed/photo/1">Open photo 1</Link>
    <Link to="/feed/photo/2">Open photo 2</Link>
    <Outlet name="modal" />
  </section>
))
