import { component$ } from "@qwik.dev/core"
import { Caught } from "#app/components/caught.tsx"

export default component$(() => (
  <main>
    <h1>Caught page</h1>
    <Caught throws />
  </main>
))
