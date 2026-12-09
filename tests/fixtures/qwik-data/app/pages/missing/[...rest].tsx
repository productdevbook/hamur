import { $, component$ } from "@qwik.dev/core"
import { setResponseStatus, useAsyncData, useRequestURL } from "@hamur/adapter-qwik"
import { Filler } from "#app/components/filler.tsx"

export default component$(() => {
  const path = useRequestURL().pathname
  const entry = useAsyncData(
    `entry:${path}`,
    $(async () => {
      await new Promise((done) => setTimeout(done, 50))
      return path === "/missing/found" ? { title: "Found entry" } : null
    }),
  )
  if (!entry.data) setResponseStatus(404)
  return (
    <main>
      <h1 id="entry">{entry.data ? entry.data.title : "No entry at this path"}</h1>
      <Filler />
    </main>
  )
})
