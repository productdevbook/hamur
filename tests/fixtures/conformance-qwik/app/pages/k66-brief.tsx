import { component$ } from "@qwik.dev/core"
import { loadK66Brief } from "#server"
import { read } from "@hamur/adapter-qwik"

export const reads = { k66Brief: read(loadK66Brief) }

export default component$(() => (
  <main>
    <h1 id="k66-brief">K66 brief</h1>
  </main>
))
