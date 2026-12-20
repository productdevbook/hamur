import { component$ } from "@qwik.dev/core"

export const meta = { head: { title: "SPA rule" } }

document.documentElement.dataset.spaRule = "loaded"

export default component$(() => (
  <main>
    <h1>SPA rule</h1>
  </main>
))
