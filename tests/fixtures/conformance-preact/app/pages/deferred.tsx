import { Await, useData, read } from "@hamur/adapter-preact"
import type { PageMeta } from "hamur/app"
import { loadDeferred, loadDeferredSlow } from "#server"

export const reads = { deferred: read(loadDeferred), slow: read(loadDeferredSlow, undefined, { lazy: true }) }

export const meta = { rules: { stream: true } } satisfies PageMeta

export default function K68Deferred() {
  const {
    deferred: { fast },
    slow,
  } = useData(reads)
  return (
    <main>
      <h1>K68 deferred</h1>
      <p id="k68-fast">{`K68 fast: ${fast}`}</p>
      <Await resolve={slow} fallback={<p id="k68-waiting">K68 waiting</p>}>
        {(value) => <p id="k68-slow">{`K68 slow: ${value}`}</p>}
      </Await>
    </main>
  )
}
