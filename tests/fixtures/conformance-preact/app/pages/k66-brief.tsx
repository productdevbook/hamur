import { loadK66Brief } from "#server"
import { read } from "@hamur/adapter-preact"

export const reads = { k66Brief: read(loadK66Brief) }

export default function K66Brief() {
  return (
    <main>
      <h1 id="k66-brief">K66 brief</h1>
    </main>
  )
}
