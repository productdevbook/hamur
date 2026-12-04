import { island } from "@hamur/adapter-html"
import type { PageMeta } from "hamur/app"
import Broken from "../../islands/Broken.ts"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function FailIsland(): string {
  return `<article><h1>Island page ok</h1>${island(Broken, { label: "broken" })}</article>`
}
