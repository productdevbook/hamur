import { island } from "@hamur/adapter-html"
import type { PageMeta } from "hamur/app"
import Holder from "#app/islands/preact/Holder"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Nested(): string {
  return `<article><h1>Nested</h1>${island(Holder, {})}</article>`
}
