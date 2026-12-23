import { useMatches } from "@hamur/adapter-react"
import type { ReactNode } from "react"

export default function MatchesLayout({ children }: { children?: ReactNode }) {
  const matches = useMatches()
  const parent = matches.find((match) => match.name === "matches")?.data?.matches
  const child = matches.find((match) => match.name === "matches-child")?.data?.matchesChild
  return (
    <div>
      <header>Matches layout</header>
      <p>{`Titles: ${[parent, child].flatMap((data) => data?.title ?? []).join("|")}`}</p>
      <p>{`Parent loads: ${parent?.loads ?? "none"}`}</p>
      <p>{`Child data: ${JSON.stringify(child ?? null)}`}</p>
      {children}
    </div>
  )
}
