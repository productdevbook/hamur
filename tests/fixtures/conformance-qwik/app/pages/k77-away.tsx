import { component$ } from "@qwik.dev/core"
import { useData, read } from "@hamur/adapter-qwik"
import { k77Away } from "#server"

export const reads = { value: read(k77Away) }

export default component$(() => {
  const data = useData(reads)
  return (
    <main>
      <h1>K77 away</h1>
      <p>{`Data: ${JSON.stringify(data.value)}`}</p>
    </main>
  )
})
