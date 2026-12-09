import { component$ } from "@qwik.dev/core"
import { Counter } from "#app/components/counter.tsx"

export const meta = { ssr: false }

export default component$(() => (
  <main>
    <h1>Client page</h1>
    <Counter />
  </main>
))
