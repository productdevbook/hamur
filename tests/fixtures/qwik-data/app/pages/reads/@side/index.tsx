import { component$ } from "@qwik.dev/core"
import { read, useData } from "@hamur/adapter-qwik"
import { loadSide } from "#server"
import { reads as pageReads } from "../../reads.tsx"

export const reads = { side: read(loadSide) }

export default component$(() => {
  const data = useData(reads)
  const page = useData(pageReads)
  return (
    <aside>
      <p id="side">{data.value.side.aside}</p>
      <p id="side-above">{page.value.home.greeting}</p>
    </aside>
  )
})
