import { component$ } from "@qwik.dev/core"
import { loadK61Broken } from "#server"
import { read } from "@hamur/adapter-qwik"

export const reads = { k61Broken: read(loadK61Broken) }

export default component$(() => <h1>K61 broken ok</h1>)
