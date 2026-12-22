import { Await, useData, read } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import { loadSlowPlainLate } from "#server"

export const reads = { late: read(loadSlowPlainLate, undefined, { lazy: true }) }

export const meta = { rules: { stream: true } } satisfies PageMeta

export default function SlowPlain() {
  const { late } = useData(reads)
  return (
    <main>
      <h1>Slow plain</h1>
      <Await resolve={late} fallback={<p>Pending</p>}>
        {(text) => <p id="late">{text}</p>}
      </Await>
    </main>
  )
}
