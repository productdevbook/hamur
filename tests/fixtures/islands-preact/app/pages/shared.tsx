import { Island } from "@hamur/adapter-preact"
import type { PageMeta } from "hamur/app"
import Counter from "../islands/Counter.tsx"
import Shared from "../islands/Shared.tsx"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function SharedPage() {
  return (
    <article>
      <h1>Shared</h1>
      <Island component={Shared} props={{ name: "a" }}>
        <p id="slot">HAMUR_ISLAND_SLOT_MARKER_603 children</p>
        <Island component={Counter} props={{ start: 7, label: "Slotted" }} />
      </Island>
      <Island component={Shared} props={{ name: "b" }} />
    </article>
  )
}
