import { component$, useSignal } from "@qwik.dev/core"
import Card from "#app/components/Card.server.tsx"

export default component$(() => {
  const bumps = useSignal(0)
  const rendered = bumps.value
  return (
    <main>
      <h1>Server copies</h1>
      <button type="button" id="bump" onClick$={() => bumps.value++}>
        Bump: {rendered}
      </button>
      <section id="first">
        <Card text="same" />
      </section>
      <section id="second">
        <Card text="same" />
      </section>
    </main>
  )
})
