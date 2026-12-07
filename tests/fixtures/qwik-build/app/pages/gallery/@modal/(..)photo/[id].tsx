import { component$, useSignal } from "@qwik.dev/core"

export default component$(() => {
  const open = useSignal(true)
  return <button onClick$={() => (open.value = !open.value)}>Photo modal {String(open.value)}</button>
})
