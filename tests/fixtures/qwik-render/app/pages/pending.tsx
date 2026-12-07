import { component$, Pending } from "@qwik.dev/core"

const Slow = component$(() => {
  const value = new Promise<string>((done) => setTimeout(() => done("Value: 42"), 200))
  return <p id="value">{value}</p>
})

export default component$(() => (
  <main>
    <h1>Pending page</h1>
    <Pending fallback$={() => <p id="pending-fallback">Loading the value</p>}>
      <Slow />
    </Pending>
  </main>
))
