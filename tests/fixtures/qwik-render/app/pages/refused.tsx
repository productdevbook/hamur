import { component$ } from "@qwik.dev/core"
import { Caught } from "../components/caught.tsx"

export const meta = { scripts: false }

export default component$(() => (
  <main>
    <h1>Refused page</h1>
    <Caught throws />
  </main>
))
