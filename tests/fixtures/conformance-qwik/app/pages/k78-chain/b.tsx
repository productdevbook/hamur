import { component$, useComputed$ } from "@qwik.dev/core"
import { useData, read } from "@hamur/adapter-qwik"
import { k78Row } from "#server"

export const reads = { k78Row: read(k78Row, { chain: "b" }) }

export default component$(() => {
  const loaded = useData(reads)
  const data = useComputed$(() => loaded.value.k78Row)
  return (
    <main>
      <h1>K78 chain b</h1>
      <p>{`Data: ${JSON.stringify(data.value)}`}</p>
    </main>
  )
})
