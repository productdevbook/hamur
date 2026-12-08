import { component$ } from "@qwik.dev/core"
import { Outlet } from "@hamur/adapter-qwik"

/** The layout of every page. */
export default component$(() => <Outlet />)
