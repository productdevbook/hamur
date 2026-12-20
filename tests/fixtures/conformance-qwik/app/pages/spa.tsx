import { component$ } from "@qwik.dev/core"

export const meta = { ssr: false, head: { title: "SPA" } }

document.documentElement.dataset.spa = "loaded"

export default component$(() => (
  <main>
    <h1>SPA</h1>
  </main>
))
