import { component$, useComputed$ } from "@qwik.dev/core"
import { Outlet, read, useData, useMatches } from "@hamur/adapter-qwik"
import { loadK59Layout } from "#server"

export const reads = { k59Layout: read(loadK59Layout) }

export default component$(() => {
  const data = useData(reads)
  const layout = useComputed$(() => data.value.k59Layout)
  const matches = useMatches()
  const a = useComputed$(() => matches.value.find((match) => match.name === "k59")?.data?.k59)
  const b = useComputed$(() => matches.value.find((match) => match.name === "k59-child")?.data?.k59Child)
  return (
    <div>
      <header>K59 layout</header>
      <p>{`K59 user: ${layout.value.user}`}</p>
      <p>{`K59 layout runs: ${layout.value.runs}`}</p>
      <p>{`K59 layout at: ${layout.value.at}`}</p>
      <p>{`K59 a runs: ${a.value?.runs ?? "none"}`}</p>
      <p>{`K59 b runs: ${b.value?.runs ?? "none"}`}</p>
      <Outlet />
    </div>
  )
})
