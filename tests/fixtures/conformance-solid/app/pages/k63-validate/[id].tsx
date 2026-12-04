import { useRoute } from "@hamur/adapter-solid"
import type { PageMeta } from "hamur/app"

export const meta = { validate: (route) => /^\d+$/.test(String(route.params.id)) } satisfies PageMeta

export default function K63Validate() {
  const route = useRoute()
  return (
    <main>
      <h1>K63 validate</h1>
      <p>{`K63 validated id: ${String(route().params.id)}`}</p>
    </main>
  )
}
