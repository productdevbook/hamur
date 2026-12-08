import { component$, useSignal } from "@qwik.dev/core"
import Card from "#app/components/Card.server.tsx"

export default component$(() => {
  const bumps = useSignal(0)
  const text = useSignal("hello")
  const rendered = bumps.value
  return (
    <main>
      <h1>Server re-render</h1>
      <button type="button" id="bump" onClick$={() => bumps.value++}>
        Bump: {rendered}
      </button>
      <button type="button" id="change" onClick$={() => (text.value = "changed")}>
        Change text
      </button>
      <Card text={text.value} />
    </main>
  )
})
