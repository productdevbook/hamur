import { island } from "@hamur/adapter-html"
import type { PageMeta } from "hamur/app"
import SvelteCounter from "#app/islands/svelte/SvelteCounter"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Svelte(): string {
  return `<article><h1>Svelte only</h1>${island(SvelteCounter, { start: 3, label: "Svelte" }, { on: "visible" })}</article>`
}
