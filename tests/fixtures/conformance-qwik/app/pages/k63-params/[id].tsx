import { component$ } from "@qwik.dev/core"
import { useRoute } from "@hamur/adapter-qwik"
import type { PageMeta } from "hamur/app"

const integer = {
  "~standard": {
    version: 1 as const,
    vendor: "k63",
    validate: (value: unknown) =>
      /^\d+$/.test(String(value)) ? { value: Number(value) } : { issues: [{ message: "not an integer" }] },
  },
}

export const meta = { params: { id: integer } } satisfies PageMeta

export default component$(() => {
  const route = useRoute()
  return (
    <main>
      <h1>K63 params</h1>
      <p>{`K63 typed id: ${typeof route.params.id} ${String(route.params.id)}`}</p>
    </main>
  )
})
