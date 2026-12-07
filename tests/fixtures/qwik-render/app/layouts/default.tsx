import { component$, useSignal } from "@qwik.dev/core"
import { Outlet } from "@hamur/adapter-qwik"

export default component$(() => {
  const count = useSignal(0)
  return (
    <div data-layout="default">
      <nav>
        <a href="/">Home</a>
        <a href="/about">About</a>
      </nav>
      <button type="button" id="layout-count" onClick$={() => count.value++}>
        Layout count: {count.value}
      </button>
      <Outlet />
    </div>
  )
})
