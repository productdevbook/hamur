import { component$ } from "@qwik.dev/core"
import { Await, read, searchParam, useData } from "@hamur/adapter-qwik"
import type { PageMeta } from "hamur/app"
import K67Child from "../components/K67Child.tsx"
import { loadStreamChild } from "#server"

export const reads = {
  child: read(loadStreamChild, { hold: searchParam("hold"), release: searchParam("release") }, { lazy: true }),
}

export const meta = { rules: { stream: true } } satisfies PageMeta

export default component$(() => {
  const data = useData(reads)
  return (
    <main>
      <h1>K67 stream</h1>
      <Await value={data.value.child} fallback={<p id="k67-pending">K67 pending</p>}>
        <K67Child text={data.value.child} />
      </Await>
    </main>
  )
})
