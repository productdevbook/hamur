import { useRoute } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"

const integer = {
  "~standard": {
    version: 1 as const,
    vendor: "test",
    validate: (value: unknown) =>
      /^\d+$/.test(String(value)) ? { value: Number(value) } : { issues: [{ message: "not an integer" }] },
  },
}

export const meta = { params: { id: integer } } satisfies PageMeta

export default function Person() {
  const route = useRoute()
  return (
    <main>
      <h1>{`Person ${typeof route.params.id} ${String(route.params.id)}`}</h1>
    </main>
  )
}
