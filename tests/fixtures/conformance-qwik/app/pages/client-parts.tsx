import { component$ } from "@qwik.dev/core"
import { ClientOnly, DevOnly } from "@hamur/adapter-qwik"

export default component$(() => (
  <main>
    <h1>Client parts</h1>
    <ClientOnly fallback={<p>client-fallback</p>}>
      <p>client-children</p>
    </ClientOnly>
    <DevOnly fallback={<p>dev-fallback</p>}>
      <p>DEVONLY_MARKER_C610</p>
    </DevOnly>
  </main>
))
