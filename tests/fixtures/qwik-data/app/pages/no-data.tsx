import { component$, useTask$ } from "@qwik.dev/core"
import { Filler } from "#app/components/filler.tsx"

const AfterWait = component$(() => {
  useTask$(async () => {
    await new Promise((done) => setTimeout(done, 1_000))
  })
  return <p id="after-wait">After the wait</p>
})

export default component$(() => (
  <main>
    <h1>No data page</h1>
    <Filler />
    <AfterWait />
  </main>
))
