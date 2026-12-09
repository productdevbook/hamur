import { component$ } from "@qwik.dev/core"
import auth from "../middleware/auth.ts"

export const meta = { middleware: [auth] }

export default component$(() => (
  <main>
    <h1>Admin</h1>
  </main>
))
