import { island } from "@hamur/adapter-html"
import type { PageMeta } from "hamur/app"
import Counter from "../islands/Counter.ts"
import { FORGED, GUESSED } from "../forged.ts"

export const meta = { hydrate: "islands" } satisfies PageMeta

const escape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

export default function Forged(): string {
  return `<article>
<p id="forged-text">${escape(FORGED)}</p>
<p id="forged-attribute" title="${escape(FORGED)}">
forged attribute
</p>
<p id="guessed">${escape(GUESSED)}</p>
${island(Counter, { start: 3, label: "Forged" })}
</article>`
}
