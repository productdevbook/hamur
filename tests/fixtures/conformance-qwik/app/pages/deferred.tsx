import { component$ } from "@qwik.dev/core"
import { Await, useData } from "@hamur/adapter-qwik"
import type { PageMeta } from "hamur/app"
import K68Slow from "../components/K68Slow.tsx"

export const meta = { rules: { stream: true } } satisfies PageMeta

export default component$(() => {
  const data = useData<{ fast: number; slow: Promise<number> }>()
  return (
    <main>
      <h1>K68 deferred</h1>
      <p id="k68-fast">{`K68 fast: ${data.value.fast}`}</p>
      <Await value={data.value.slow} fallback={<p id="k68-waiting">K68 waiting</p>}>
        <K68Slow value={data.value.slow} />
      </Await>
    </main>
  )
})
