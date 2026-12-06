import { component$, Pending } from "@qwik.dev/core"
import { Counter } from "./counter.tsx"

const VALUE_MS = 500

const Slow = component$(() => {
  const value = new Promise<string>((done) => setTimeout(() => done("Value: 42"), VALUE_MS))
  return <p id="value">{value}</p>
})

export default component$(() => (
  <main>
    <h1>Pending</h1>
    <Counter />
    <Pending fallback$={() => <p id="pending-fallback">Loading the value</p>}>
      <Slow />
    </Pending>
  </main>
))
