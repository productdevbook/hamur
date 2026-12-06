import { component$, useSignal } from "@qwik.dev/core"

export const Counter = component$(() => {
  const count = useSignal(0)
  return (
    <button type="button" id="count" onClick$={() => count.value++}>
      Count: {count.value}
    </button>
  )
})
