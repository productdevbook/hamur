import { component$ } from "@qwik.dev/core"
import { Link, Outlet } from "@hamur/adapter-qwik"

export const meta = { layout: false }

export default component$(() => (
  <main>
    <h1>Gallery</h1>
    <Link to="/picture/one">Open picture</Link>
    <Outlet name="modal" />
  </main>
))
