import { Island } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import Player from "../islands/Player.tsx"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function SwapC() {
  return (
    <article>
      <nav data-hamur-swap="">
        <a href="/swap-d">To D</a>
        <a href="/swap-e">To E</a>
      </nav>
      <h1>Swap C</h1>
      <Island component={Player} props={{ title: "Player C" }} persist="player" />
    </article>
  )
}
