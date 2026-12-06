import { component$, useSignal } from "@qwik.dev/core"
import { Outlet } from "../outlet.tsx"

export default component$(() => {
  const count = useSignal(0)
  return (
    <div data-layout="shell">
      <button type="button" id="shell-count" onClick$={() => count.value++}>
        Shell count: {count.value}
      </button>
      <Outlet level={1} />
    </div>
  )
})
