import { component$ } from "@qwik.dev/core"
import { read, useData } from "@hamur/adapter-qwik"
import { k77Chained } from "#server"

export const reads = { chained: read(k77Chained) }

export default component$(() => {
  const data = useData(reads)
  return (
    <main>
      <h1>K77 child</h1>
      <p>{`Data: ${JSON.stringify(data.value)}`}</p>
    </main>
  )
})
