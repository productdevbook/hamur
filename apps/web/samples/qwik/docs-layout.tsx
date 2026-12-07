import { component$ } from "@qwik.dev/core"
import { Outlet } from "@hamur/adapter-qwik"

export default component$(() => (
  <main class="docs">
    <Outlet />
  </main>
))
