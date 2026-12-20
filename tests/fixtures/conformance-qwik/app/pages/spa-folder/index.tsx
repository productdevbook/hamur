import { component$ } from "@qwik.dev/core"

export const meta = { head: { title: "SPA folder" } }

document.documentElement.dataset.spaFolder = "loaded"

export default component$(() => (
  <main>
    <h1>SPA folder</h1>
  </main>
))
