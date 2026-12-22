import { component$ } from "@qwik.dev/core"
import { read, useData } from "@hamur/adapter-qwik"
import { getVisit } from "#server"

export const meta = { ssr: false, layout: false }

export const reads = { visit: read(getVisit) }

document.documentElement.dataset.browser = "loaded"

export default component$(() => {
  const data = useData(reads)
  return (
    <main>
      <h1>Browser</h1>
      <p>{`Visit ${data.value.visit.run} of the browser`}</p>
    </main>
  )
})
