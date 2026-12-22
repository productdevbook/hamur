import { component$ } from "@qwik.dev/core"
import { Outlet, read } from "@hamur/adapter-qwik"
import { getVisit } from "#server"

export const reads = { visit: read(getVisit) }

export default component$(() => (
  <div>
    <header>Shelf</header>
    <Outlet />
  </div>
))
