import { component$ } from "@qwik.dev/core"
import { Throws } from "#app/components/throws.tsx"

export default component$(() => (
  <main>
    <h1>Uncaught page</h1>
    <Throws message="thrown with no boundary" />
  </main>
))
