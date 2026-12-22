import { component$ } from "@qwik.dev/core"
import { loadBroken } from "#server"
import { read } from "hamur/app"

export const reads = { broken: read(loadBroken) }

export default component$(() => (
  <main>
    <h1>Broken page</h1>
  </main>
))
