import { component$ } from "@qwik.dev/core"
import { loadDashFatal } from "#server"
import { read } from "@hamur/adapter-qwik"

export const reads = { dashFatal: read(loadDashFatal) }

export default component$(() => <h1>K61 fatal</h1>)
