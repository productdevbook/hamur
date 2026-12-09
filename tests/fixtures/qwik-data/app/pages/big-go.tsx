import { component$ } from "@qwik.dev/core"
import { Navigate } from "@hamur/adapter-qwik"
import { Filler } from "#app/components/filler.tsx"

export default component$(() => (
  <main>
    <h1>Big go page</h1>
    <Filler />
    <Navigate to="/" />
  </main>
))
