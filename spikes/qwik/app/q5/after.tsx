import { Catch, component$ } from "@qwik.dev/core"
import { Counter } from "./counter.tsx"
import { fallback } from "./fallback.tsx"

const LATE_MS = 300

const ThrowsLate = component$(() => {
  const late = new Promise<string>((_, fail) =>
    setTimeout(() => fail(new Error("thrown after the first flush")), LATE_MS),
  )
  return <p id="late">{late}</p>
})

export default component$(() => (
  <main>
    <h1>After the first flush</h1>
    <Counter />
    <Catch fallback$={fallback}>
      <p id="level">The level that throws</p>
      <ThrowsLate />
    </Catch>
  </main>
))
