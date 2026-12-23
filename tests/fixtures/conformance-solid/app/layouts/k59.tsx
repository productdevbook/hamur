import { read, useData, useMatches } from "@hamur/adapter-solid"
import type { JSX } from "@solidjs/web"
import { loadK59Layout } from "#server"

export const reads = { k59Layout: read(loadK59Layout) }

export default function K59Layout(props: { children?: JSX.Element }) {
  const data = useData(reads)
  const layout = () => data().k59Layout
  const matches = useMatches()
  const a = () => matches().find((match) => match.name === "k59")?.data?.k59
  const b = () => matches().find((match) => match.name === "k59-child")?.data?.k59Child
  return (
    <div>
      <header>K59 layout</header>
      <p>{`K59 user: ${layout().user}`}</p>
      <p>{`K59 layout runs: ${layout().runs}`}</p>
      <p>{`K59 layout at: ${layout().at}`}</p>
      <p>{`K59 a runs: ${a()?.runs ?? "none"}`}</p>
      <p>{`K59 b runs: ${b()?.runs ?? "none"}`}</p>
      {props.children}
    </div>
  )
}
