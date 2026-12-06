import { component$, useSignal } from "@qwik.dev/core"

export const Title = component$(() => <h1>Qwik in Bun.build</h1>)

export default component$(() => {
  const count = useSignal(0)
  return (
    <main>
      <Title />
      <p id="count">Count: {count.value}</p>
      <button type="button" onClick$={() => count.value++}>
        Add one
      </button>
    </main>
  )
})
