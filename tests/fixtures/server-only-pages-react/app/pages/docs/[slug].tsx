import { useRoute } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"

export const meta = { serverOnly: true } satisfies PageMeta

export default function Doc() {
  return <h1>{`Doc ${String(useRoute().params.slug)}`}</h1>
}
