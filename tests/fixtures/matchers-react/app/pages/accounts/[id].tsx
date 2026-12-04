import { useRoute } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"

export const meta = { validate: (route) => /^\d+$/.test(String(route.params.id)) } satisfies PageMeta

export default function Account() {
  const route = useRoute()
  return (
    <main>
      <h1>{`Account ${String(route.params.id)}`}</h1>
    </main>
  )
}
