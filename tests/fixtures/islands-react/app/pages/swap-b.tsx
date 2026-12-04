import { Island } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import Counter from "../islands/Counter.tsx"
import Player from "../islands/Player.tsx"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function SwapB() {
  return (
    <article>
      <nav data-hamur-swap="">
        <a href="/swap-a">To A</a>
      </nav>
      <h1>Swap B</h1>
      <Island component={Player} props={{ title: "Player" }} persist="player" />
      <Island component={Counter} props={{ start: 0, label: "B" }} />
    </article>
  )
}
