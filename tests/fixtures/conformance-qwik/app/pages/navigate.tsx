import { component$ } from "@qwik.dev/core"
import { Navigate } from "@hamur/adapter-qwik"

export default component$(() => (
  <main>
    <h1>Navigate</h1>
    <Navigate to="/about" />
  </main>
))
