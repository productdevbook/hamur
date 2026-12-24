import { useState } from "preact/hooks"
import { Await, useData, read } from "@hamur/adapter-preact"
import type { PageMeta } from "hamur/app"
import { loadDeferredSlow } from "#server"

export const reads = { slow: read(loadDeferredSlow, undefined, { lazy: true }) }

export const meta = { rules: { stream: true } } satisfies PageMeta

export default function EarlyTapsLatePage() {
  const { slow } = useData(reads)
  const [first, setFirst] = useState(0)
  const [late, setLate] = useState(0)
  return (
    <main>
      <h1>Early taps late</h1>
      <button id="first" type="button" onClick={() => setFirst((n) => n + 1)}>
        First
      </button>
      <Await resolve={slow} fallback={<p id="waiting">Waiting</p>}>
        {() => (
          <button id="late" type="button" onClick={() => setLate((n) => n + 1)}>
            Late
          </button>
        )}
      </Await>
      <p id="out">{`first: ${first}, late: ${late}`}</p>
    </main>
  )
}
