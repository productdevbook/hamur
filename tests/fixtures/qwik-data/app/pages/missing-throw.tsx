import { $, component$ } from "@qwik.dev/core"
import { useAsyncData } from "@hamur/adapter-qwik"
import { createError } from "hamur/app"

export default component$(() => {
  const entry = useAsyncData(
    "thrown-entry",
    $(async () => {
      await new Promise((done) => setTimeout(done, 50))
      return null as { title: string } | null
    }),
  )
  if (!entry.data) throw createError({ status: 404, message: "No entry at this path" })
  return (
    <main>
      <h1 id="entry">{entry.data.title}</h1>
    </main>
  )
})
