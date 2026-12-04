import { useData, useMatches, useRouteData } from "@hamur/adapter-react"
import type { ReactNode } from "react"

export default function MatchesLayout({ children }: { children?: ReactNode }) {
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
