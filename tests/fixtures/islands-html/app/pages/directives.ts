import { island } from "@hamur/adapter-html"
import type { PageMeta } from "hamur/app"
import Below from "../islands/Below.ts"
import Eager from "../islands/Eager.ts"
import Idle from "../islands/Idle.ts"
import Narrow from "../islands/Narrow.ts"
import Only from "../islands/Only.ts"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Directives(): string {
  return `<article>
<h1>Directives</h1>
${island(Eager, { label: "eager" })}
${island(Idle, { label: "idle" }, { on: "idle" })}
${island(Narrow, { label: "narrow" }, { on: { media: "(max-width: 600px)" } })}
${island(Only, { label: "only" }, { on: "only", fallback: '<p id="only-fallback">only-fallback</p>' })}
<div style="height:3000px"></div>
${island(Below, { label: "below" }, { on: "visible" })}
</article>`
}
