import { component$ } from "@qwik.dev/core"
import { Outlet } from "@hamur/adapter-qwik"

/** The app root: every page renders inside it. */
export default component$(() => <Outlet />)
