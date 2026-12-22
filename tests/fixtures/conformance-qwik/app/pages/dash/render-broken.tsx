import { component$, useComputed$ } from "@qwik.dev/core"
import { useData, read } from "@hamur/adapter-qwik"
import { loadK61RenderBroken } from "#server"

export const reads = { k61RenderBroken: read(loadK61RenderBroken) }

export default component$(() => {
  const loaded = useData(reads)
  const data = useComputed$(() => loaded.value.k61RenderBroken)
  if (data.value.broken) throw new Error("K61 render broke")
  return <h1>K61 render ok</h1>
})
