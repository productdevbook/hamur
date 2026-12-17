import { Island } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import Player from "../islands/Player.tsx"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function SwapFind() {
  return (
    <article>
      <nav data-hamur-swap="" data-hamur-prefetch="hover tap">
        <a href="/swap-b">To B early</a>
      </nav>
      <h1>Swap find</h1>
      <Island component={Player} props={{ title: "Player" }} persist="player" />
    </article>
  )
}
