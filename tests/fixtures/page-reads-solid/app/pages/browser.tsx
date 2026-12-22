import { read, useData } from "@hamur/adapter-solid"
import { getVisit } from "#server"

export const meta = { ssr: false, layout: false }

export const reads = { visit: read(getVisit) }

document.documentElement.dataset.browser = "loaded"

export default function Browser() {
  const data = useData(reads)
  return (
    <main>
      <h1>Browser</h1>
      <p>{`Visit ${data().visit.run} of the browser`}</p>
    </main>
  )
}
