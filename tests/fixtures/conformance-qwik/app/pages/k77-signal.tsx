import { component$ } from "@qwik.dev/core"
import { read, searchParam, useData } from "@hamur/adapter-qwik"
import { k77Aborted } from "#server"

export const reads = { aborted: read(k77Aborted, { wait: searchParam("wait") }) }

export default component$(() => {
  const data = useData(reads)
  return (
    <main>
      <h1>K77 signal</h1>
      <p>{`Data: ${JSON.stringify(data.value)}`}</p>
    </main>
  )
})
