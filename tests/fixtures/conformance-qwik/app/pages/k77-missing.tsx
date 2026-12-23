import { component$ } from "@qwik.dev/core"
import { useData, read } from "@hamur/adapter-qwik"
import { k77Missing } from "#server"

export const reads = { value: read(k77Missing) }

export default component$(() => {
  const data = useData(reads)
  return (
    <main>
      <h1>K77 missing</h1>
      <p>{`Data: ${JSON.stringify(data.value)}`}</p>
    </main>
  )
})
