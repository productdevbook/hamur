import { component$ } from "@qwik.dev/core"
import { read } from "@hamur/adapter-qwik"
import { getVisit } from "#server"

export const meta = { ssr: false, layout: false }

export const reads = { visit: read(getVisit) }

document.documentElement.dataset.browser = "loaded"

export default component$(() => (
  <main>
    <h1>Browser</h1>
  </main>
))
