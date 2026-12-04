import { island } from "@hamur/adapter-html"
import type { PageMeta } from "hamur/app"
import Counter from "../islands/Counter.ts"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function UnknownDirective(): string {
  return island(Counter, { start: 0, label: "x" }, { on: "hover" as "load" })
}
