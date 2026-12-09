import { component$ } from "@qwik.dev/core"
import { Await, ErrorBoundary, useData } from "@hamur/adapter-qwik"
import K68Slow from "../components/K68Slow.tsx"

const Failed = component$(() => <p id="k68-error">K68 error</p>)

export default component$(() => {
  const data = useData<{ slow: Promise<number> }>()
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
