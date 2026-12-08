import { component$ } from "@qwik.dev/core"
import { Await, useData } from "@hamur/adapter-qwik"
import { SlowValue } from "#app/components/slow-value.tsx"

export const meta = { scripts: false }

export default component$(() => {
  const data = useData<{ fast: number; slow: Promise<number> }>()
  return (
    <main>
      <h1>Deferred static</h1>
      <p id="fast">Fast: {data.value?.fast}</p>
      <Await value={data.value?.slow} fallback={<p id="waiting">Waiting</p>}>
        <SlowValue value={data.value!.slow} />
      </Await>
    </main>
  )
})
