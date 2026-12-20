import { component$ } from "@qwik.dev/core"
import { Navigate } from "@hamur/adapter-qwik"

export default component$(() => (
  <main>
    <h1>Navigate state replace</h1>
    <Navigate to="/navigate-state-target" replace state={{ from: "old" }} />
  </main>
))
