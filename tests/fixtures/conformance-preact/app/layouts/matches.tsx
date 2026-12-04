import { useData, useMatches, useRouteData } from "@hamur/adapter-preact"
import type { ComponentChildren } from "preact"

export default function MatchesLayout({ children }: { children?: ComponentChildren }) {
  const matches = useMatches()
  const parent = useRouteData("matches" as never) as { loads: number } | undefined
  const child = useRouteData("matches-child" as never) as unknown
  return (
    <div>
      <header>Matches layout</header>
      <p>{`Titles: ${matches.map((match) => match.data?.title).join("|")}`}</p>
      <p>{`Parent loads: ${parent?.loads ?? "none"}`}</p>
      <p>{`Child data: ${JSON.stringify(child ?? null)}`}</p>
      <p>{`Layout data: ${JSON.stringify(useData())}`}</p>
      {children}
    </div>
  )
}
