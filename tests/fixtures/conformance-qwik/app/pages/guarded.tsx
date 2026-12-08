import { component$ } from "@qwik.dev/core"
import type { PageMeta } from "hamur/app"
import auth from "../middleware/auth.ts"

export const meta = { middleware: auth } satisfies PageMeta

export default component$(() => (
  <main>
    <h1>Guarded</h1>
  </main>
))
