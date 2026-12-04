import { useData, useRouteData } from "@hamur/adapter-preact"
import type { ComponentChildren } from "preact"

export default function K59Layout({ children }: { children?: ComponentChildren }) {
  const layout = useData<{ user: string; runs: number; at: number }>()
  const a = useRouteData("k59" as never) as { runs: number } | undefined
  const b = useRouteData("k59-child" as never) as { runs: number } | undefined
  return (
    <div>
      <header>K59 layout</header>
      <p>{`K59 user: ${layout?.user ?? "none"}`}</p>
      <p>{`K59 layout runs: ${layout?.runs ?? "none"}`}</p>
      <p>{`K59 layout at: ${layout?.at ?? "none"}`}</p>
      <p>{`K59 a runs: ${a?.runs ?? "none"}`}</p>
      <p>{`K59 b runs: ${b?.runs ?? "none"}`}</p>
      {children}
    </div>
  )
}
