import { island } from "@hamur/adapter-html"
import Counter from "#app/islands/react/Counter"
import ReactBroken from "#app/islands/react/Broken"
import SvelteBroken from "#app/islands/svelte/Broken"

export default function Failing(): string {
  return `<main><h1>Failing</h1>${island(Counter, { start: 1, label: "React" })}${island(ReactBroken, {})}${island(SvelteBroken, {})}</main>`
}
