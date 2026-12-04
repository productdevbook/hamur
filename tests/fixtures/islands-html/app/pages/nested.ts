import { island, useRoute } from "@hamur/adapter-html"
import type { PageMeta } from "hamur/app"
import Panel from "../islands/Panel.ts"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Nested(): string {
  return island(Panel, { where: useRoute().name })
}
