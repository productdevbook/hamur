import { component$ } from "@qwik.dev/core"
import { Throws } from "#app/components/throws.tsx"

export default component$(() => (
  <main>
    <h1>Throws page</h1>
    <Throws message="thrown in the page" />
  </main>
))
