import { component$ } from "@qwik.dev/core"
import { Throws } from "#app/components/throws.tsx"

export const meta = { scripts: false }

export default component$(() => (
  <main>
    <h1>Quiet page</h1>
    <Throws message="thrown on a script-free page" />
  </main>
))
