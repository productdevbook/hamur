import { Catch, component$ } from "@qwik.dev/core"
import { Counter } from "./counter.tsx"
import { fallback } from "./fallback.tsx"

const Throws = component$(() => {
  throw new Error("thrown before the first flush")
})

export default component$(() => (
  <main>
    <h1>Before the first flush</h1>
    <Counter />
    <Catch fallback$={fallback}>
      <p id="level">The level that throws</p>
      <Throws />
    </Catch>
  </main>
))
