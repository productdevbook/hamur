import { Island } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import Counter from "../islands/Counter.tsx"
import Hover from "../islands/Hover.tsx"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function HoverPage() {
  return (
    <article>
      <h1>Module directive</h1>
      <Island component={Hover} props={{ label: "hover" }} on="hover" />
      <Island component={Counter} props={{ start: 1, label: "Player" }} persist="player" persistProps />
    </article>
  )
}
