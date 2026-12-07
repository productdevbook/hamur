import { component$ } from "@qwik.dev/core"
import { Outlet } from "@hamur/adapter-qwik"

export default component$(() => (
  <section>
    <h1>Gallery</h1>
    <Outlet name="modal" />
  </section>
))
