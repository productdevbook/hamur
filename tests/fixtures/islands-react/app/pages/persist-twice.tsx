import { Island } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import Counter from "../islands/Counter.tsx"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function PersistTwice() {
  return (
    <article>
      <Island component={Counter} props={{ start: 0, label: "a" }} persist="player" />
      <Island component={Counter} props={{ start: 0, label: "b" }} persist="player" />
    </article>
  )
}
