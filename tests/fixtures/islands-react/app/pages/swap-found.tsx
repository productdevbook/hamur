import { Island, useRoute } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import Player from "../islands/Player.tsx"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function SwapFound() {
  const { query } = useRoute()
  return (
    <article>
      <h1>{`Found ${String(query.q)} from ${String(query.from)}`}</h1>
      <Island component={Player} props={{ title: "Player" }} persist="player" />
    </article>
  )
}
