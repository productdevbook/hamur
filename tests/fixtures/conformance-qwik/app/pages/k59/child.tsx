import { component$ } from "@qwik.dev/core"
import { read } from "@hamur/adapter-qwik"
import { loadK59Child } from "#server"

export const meta = { layout: "k59" }

export const reads = { k59Child: read(loadK59Child) }

export default component$(() => <p>K59 child page</p>)
