import { useData, useRouteData } from "@hamur/adapter-solid"
import type { Accessor } from "solid-js"
import type { JSX } from "@solidjs/web"

export default function K59Layout(props: { children?: JSX.Element }) {
  const layout = useData<{ user: string; runs: number; at: number }>()
  const a = useRouteData("k59" as never) as Accessor<{ runs: number } | undefined>
  const b = useRouteData("k59-child" as never) as Accessor<{ runs: number } | undefined>
  return (
    <div>
      <header>K59 layout</header>
      <p>{`K59 user: ${layout()?.user ?? "none"}`}</p>
      <p>{`K59 layout runs: ${layout()?.runs ?? "none"}`}</p>
      <p>{`K59 layout at: ${layout()?.at ?? "none"}`}</p>
      <p>{`K59 a runs: ${a()?.runs ?? "none"}`}</p>
      <p>{`K59 b runs: ${b()?.runs ?? "none"}`}</p>
      {props.children}
    </div>
  )
}
