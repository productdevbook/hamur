import { component$ } from "@qwik.dev/core"
import { loadBoom } from "#server"
import { read } from "@hamur/adapter-qwik"

export const reads = { boom: read(loadBoom) }

export default component$(() => (
  <main>
    <h1>Never</h1>
  </main>
))
