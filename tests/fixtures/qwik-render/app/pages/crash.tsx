import { component$ } from "@qwik.dev/core"
import { loadCrash } from "#server"
import { read } from "hamur/app"

export const reads = { crash: read(loadCrash) }

export default component$(() => (
  <main>
    <h1>Crash page</h1>
  </main>
))
