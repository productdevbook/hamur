import { component$, useSignal } from "@qwik.dev/core"
import { Island, Link } from "@hamur/adapter-qwik"
import First from "#app/islands/react/Counter"
import Second from "#app/islands/solid/Counter"

export default component$(() => {
  const label = useSignal("React")
  const count = useSignal(0)
  return (
    <main>
      <h1>Qwik host</h1>
      <Island component={First} props={{ start: 1, label: label.value }} />
      <Island component={Second} props={{ start: 2, label: "Solid" }} />
      <button type="button" onClick$={() => count.value++}>
        Qwik {count.value}
      </button>
      <button type="button" onClick$={() => (label.value = "View")}>
        Rename
      </button>
      <Link to="/visible">Visible</Link>
      <Link to="/other">Other</Link>
    </main>
  )
})
