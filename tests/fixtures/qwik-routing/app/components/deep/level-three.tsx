import { component$, useSignal } from "@qwik.dev/core"

export const LevelThree = component$(() => {
  const count = useSignal(0)
  return (
    <button type="button" onClick$={() => count.value++}>
      Level three: {count.value}
    </button>
  )
})
