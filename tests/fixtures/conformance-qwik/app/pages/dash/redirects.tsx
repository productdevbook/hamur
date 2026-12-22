import { component$ } from "@qwik.dev/core"
import { read } from "@hamur/adapter-qwik"
import { loadDashRedirects } from "#server"

export const reads = { dashRedirects: read(loadDashRedirects) }

export default component$(() => <h1>K61 redirects</h1>)
