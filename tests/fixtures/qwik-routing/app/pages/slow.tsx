import { component$ } from "@qwik.dev/core"
import { read } from "@hamur/adapter-qwik"

async function wait() {
  await new Promise((resolve) => setTimeout(resolve, 1500))
  return { done: true }
}

export const reads = { slow: read(wait) }

export default component$(() => (
  <main>
    <h1>Slow page</h1>
  </main>
))
