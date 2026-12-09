import { component$ } from "@qwik.dev/core"
import { useRoute } from "@hamur/adapter-qwik"
import type { PageMeta } from "hamur/app"

export const meta = { validate: (route) => /^\d+$/.test(String(route.params.id)) } satisfies PageMeta

export default component$(() => {
  const route = useRoute()
  return (
    <main>
      <h1>K63 validate</h1>
      <p>{`K63 validated id: ${String(route.params.id)}`}</p>
    </main>
  )
})
