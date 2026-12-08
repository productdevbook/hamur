import { $, component$ } from "@qwik.dev/core"
import { useAsyncData } from "@hamur/adapter-qwik"
import { Throws } from "#app/components/throws.tsx"

const Slow = component$(() => {
  const slow = useAsyncData(
    "slow",
    $(() => new Promise<string>((done) => setTimeout(() => done("slow value"), 50))),
  )
  return <p id="slow">Slow: {slow.data}</p>
})

export default component$(() => (
  <main>
    <h1>Late page</h1>
    <Slow />
    <Throws message="thrown after the first flush" />
  </main>
))
