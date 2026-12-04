import { island } from "@hamur/adapter-html"
import type { PageMeta } from "hamur/app"
import Counter from "../islands/Counter.ts"
import Only from "../islands/Only.ts"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function K70Islands(): string {
  return `<article>
<h1>K70 islands</h1>
${island(Only, {}, { on: "only", fallback: '<p id="k70-only-fallback">K70 only fallback</p>' })}
<div style="height:3000px"></div>
${island(Counter, { start: 0 }, { on: "visible" })}
</article>`
}
