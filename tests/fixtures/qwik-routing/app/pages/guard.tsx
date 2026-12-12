import { $, component$, useSignal } from "@qwik.dev/core"
import { Link, useBlocker } from "@hamur/adapter-qwik"

export default component$(() => {
  const dirty = useSignal(false)
  const asked = useSignal(false)
  const blocker = useBlocker(
    $(() => {
      asked.value = true
      return dirty.value
    }),
  )
  return (
    <main>
      <h1>Guard page</h1>
      <p id="blocker">Blocker: {blocker.state}</p>
      <p id="armed">Guard: {asked.value ? "armed" : "waiting"}</p>
      <p id="dirty">Form: {dirty.value ? "dirty" : "clean"}</p>
      <button type="button" onClick$={() => (dirty.value = true)}>
        Make dirty
      </button>
      <button type="button" onClick$={() => (dirty.value = false)}>
        Make clean
      </button>
      <button type="button" onClick$={() => blocker.proceed()}>
        Proceed
      </button>
      <Link to="/about">Leave</Link>
      <Link to="/prevent">Prevent page</Link>
    </main>
  )
})
