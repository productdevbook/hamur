import { Pending, component$ } from "@qwik.dev/core"

export const meta = { scripts: false }

const Slow = component$(() => {
  const value = new Promise<string>((done) => setTimeout(() => done("Value: 42"), 50))
  return <p id="value">{value}</p>
})

export default component$(() => (
  <main>
    <h1>Pending static</h1>
    <Pending fallback$={() => <p id="pending-fallback">Loading the value</p>}>
      <Slow />
    </Pending>
  </main>
))
