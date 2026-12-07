import { component$, useSignal } from "@qwik.dev/core"

export default component$(() => {
  const seen = useSignal(0)
  return <button onClick$={() => seen.value++}>Catch-all {seen.value}</button>
})
