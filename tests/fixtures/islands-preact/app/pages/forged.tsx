import { Island } from "@hamur/adapter-preact"
import type { PageMeta } from "hamur/app"
import Counter from "../islands/Counter.tsx"
import { FORGED, GUESSED } from "../forged.ts"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Forged() {
  return (
    <article>
      <p id="forged-text">{FORGED}</p>
      <p id="forged-attribute" title={FORGED}>
        forged attribute
      </p>
      <p id="guessed">{GUESSED}</p>
      <Island component={Counter} props={{ start: 3, label: "Forged" }} />
    </article>
  )
}
