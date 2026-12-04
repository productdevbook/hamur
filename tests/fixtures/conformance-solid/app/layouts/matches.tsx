import { useData, useMatches, useRouteData } from "@hamur/adapter-solid"
import type { Accessor } from "solid-js"
import type { JSX } from "@solidjs/web"

export default function MatchesLayout(props: { children?: JSX.Element }) {
  const matches = useMatches()
  const parent = useRouteData("matches" as never) as Accessor<{ loads: number } | undefined>
  const child = useRouteData("matches-child" as never) as Accessor<unknown>
  const data = useData()
  return (
    <div>
      <header>Matches layout</header>
      <p>{`Titles: ${matches()
        .map((match) => match.data?.title)
        .join("|")}`}</p>
      <p>{`Parent loads: ${parent()?.loads ?? "none"}`}</p>
      <p>{`Child data: ${JSON.stringify(child() ?? null)}`}</p>
      <p>{`Layout data: ${JSON.stringify(data())}`}</p>
      {props.children}
    </div>
  )
}
