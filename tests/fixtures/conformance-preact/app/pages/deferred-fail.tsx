import { Await, useData, read } from "@hamur/adapter-preact"
import { loadDeferredFail, loadDeferredFailSlow } from "#server"

export const reads = {
  deferredFail: read(loadDeferredFail),
  slow: read(loadDeferredFailSlow, undefined, { lazy: true }),
}

export default function K68DeferredFail() {
  const { slow } = useData(reads)
  return (
    <main>
      <h1>K68 deferred fail</h1>
      <Await
        resolve={slow}
        fallback={<p id="k68-waiting">K68 waiting</p>}
        error={() => <p id="k68-error">K68 error</p>}
      >
        {(value) => <p id="k68-slow">{`K68 slow: ${value}`}</p>}
      </Await>
    </main>
  )
}
