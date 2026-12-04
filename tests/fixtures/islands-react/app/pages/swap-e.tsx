import { Island } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import Player from "../islands/Player.tsx"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function SwapE() {
  return (
    <article>
      <h1>Swap E</h1>
      <Island component={Player} props={{ title: "Player E" }} persist="player" persistProps />
    </article>
  )
}
