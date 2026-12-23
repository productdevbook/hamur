import { Await, Island, useData, read } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import SolidCounter from "#app/islands/solid/Counter"
import { loadSlowLate } from "#server"

export const reads = { late: read(loadSlowLate, undefined, { lazy: true }) }

export const meta = { rules: { stream: true } } satisfies PageMeta

export default function Slow() {
  const { late } = useData(reads)
  return (
    <main>
      <h1>Slow</h1>
      <Await resolve={late} fallback={<p>Pending</p>}>
        {(text) => <p id="late">{text}</p>}
      </Await>
      <Island component={SolidCounter} props={{ start: 3, label: "Solid" }} />
    </main>
  )
}
