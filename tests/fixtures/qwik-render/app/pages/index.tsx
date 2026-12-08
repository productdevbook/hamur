import { component$ } from "@qwik.dev/core"
import { Counter } from "#app/components/counter.tsx"

export default component$(() => (
  <main>
    <h1>Home page</h1>
    <Counter />
  </main>
))
