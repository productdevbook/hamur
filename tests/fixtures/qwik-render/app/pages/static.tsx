import { component$ } from "@qwik.dev/core"
import { Caught } from "#app/components/caught.tsx"
import { Counter } from "#app/components/counter.tsx"

export const meta = { scripts: false }

export default component$(() => (
  <main>
    <h1>Static page</h1>
    <Counter />
    <Caught throws={false} />
  </main>
))
