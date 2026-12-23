import { component$ } from "@qwik.dev/core"
import { Await, ErrorBoundary, read, useData } from "@hamur/adapter-qwik"
import K68Slow from "../components/K68Slow.tsx"
import { loadDeferredFail, loadDeferredFailSlow } from "#server"

export const reads = {
  deferredFail: read(loadDeferredFail),
  slow: read(loadDeferredFailSlow, undefined, { lazy: true }),
}

const Failed = component$(() => <p id="k68-error">K68 error</p>)

export default component$(() => {
  const data = useData(reads)
  return (
    <main>
      <h1>K68 deferred fail</h1>
      <ErrorBoundary fallback={Failed}>
        <Await value={data.value.slow} fallback={<p id="k68-waiting">K68 waiting</p>}>
          <K68Slow value={data.value.slow} />
        </Await>
      </ErrorBoundary>
    </main>
  )
})
