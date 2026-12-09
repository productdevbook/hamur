import { component$, useSignal } from "@qwik.dev/core"

export const Counter = component$<{ start?: number; label?: string }>(({ start = 0, label = "Count" }) => {
  const count = useSignal(start)
  return (
    <button type="button" id="mdx-count" onClick$={() => count.value++}>
      {label}: {count.value}
    </button>
  )
})
