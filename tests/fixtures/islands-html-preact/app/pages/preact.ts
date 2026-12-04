import { island } from "@hamur/adapter-html"
import type { PageMeta } from "hamur/app"
import PreactCounter from "../islands/PreactCounter.tsx"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Preact(): string {
  return `<article><h1>Preact only</h1>${island(PreactCounter, { start: 2, label: "Preact" })}</article>`
}
