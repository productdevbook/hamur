import { component$ } from "@qwik.dev/core"
import { Await, useData, read } from "@hamur/adapter-qwik"
import K67Child from "../components/K67Child.tsx"
import { loadStreamOffChild } from "#server"

export const reads = { child: read(loadStreamOffChild, undefined, { lazy: true }) }

export default component$(() => {
  const data = useData(reads)
  return (
    <main>
      <h1>K67 stream off</h1>
      <Await value={data.value.child} fallback={<p id="k67-pending">K67 pending</p>}>
        <K67Child text={data.value.child} />
      </Await>
    </main>
  )
})
