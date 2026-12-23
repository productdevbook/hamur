import { component$ } from "@qwik.dev/core"
import { Await, read, useData } from "@hamur/adapter-qwik"
import type { PageMeta } from "hamur/app"
import K68Slow from "../components/K68Slow.tsx"
import { loadDeferred, loadDeferredSlow } from "#server"

export const reads = { deferred: read(loadDeferred), slow: read(loadDeferredSlow, undefined, { lazy: true }) }

export const meta = { rules: { stream: true } } satisfies PageMeta

export default component$(() => {
  const data = useData(reads)
  return (
    <main>
      <h1>K68 deferred</h1>
      <p id="k68-fast">{`K68 fast: ${data.value.deferred.fast}`}</p>
      <Await value={data.value.slow} fallback={<p id="k68-waiting">K68 waiting</p>}>
        <K68Slow value={data.value.slow} />
      </Await>
    </main>
  )
})
