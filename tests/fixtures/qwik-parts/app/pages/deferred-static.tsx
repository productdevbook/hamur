import { component$ } from "@qwik.dev/core"
import { Await, read, useData } from "@hamur/adapter-qwik"
import { SlowValue } from "#app/components/slow-value.tsx"
import { readFast, readSlow } from "#app/reads.ts"

export const meta = { scripts: false }

export const reads = { fast: read(readFast), slow: read(readSlow, undefined, { lazy: true }) }

export default component$(() => {
  const data = useData(reads)
  return (
    <main>
      <h1>Deferred static</h1>
      <p id="fast">Fast: {data.value.fast}</p>
      <Await value={data.value.slow} fallback={<p id="waiting">Waiting</p>}>
        <SlowValue value={data.value.slow} />
      </Await>
    </main>
  )
})
