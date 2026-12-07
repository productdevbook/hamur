import { component$ } from "@qwik.dev/core"
import { Navigate } from "@hamur/adapter-qwik"

export default component$(() => (
  <main>
    <h1>Go page</h1>
    <Navigate to="/about" />
  </main>
))
