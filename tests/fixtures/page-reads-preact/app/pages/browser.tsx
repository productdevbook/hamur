import { read, useData } from "@hamur/adapter-preact"
import { getVisit } from "#server"

export const meta = { ssr: false, layout: false }

export const reads = { visit: read(getVisit) }

document.documentElement.dataset.browser = "loaded"

export default function Browser() {
  const { visit } = useData(reads)
  return (
    <main>
      <h1>Browser</h1>
      <p>{`Visit ${visit.run} of the browser`}</p>
    </main>
  )
}
