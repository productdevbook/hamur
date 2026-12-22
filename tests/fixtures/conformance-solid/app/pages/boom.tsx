import { loadBoom } from "#server"
import { read } from "@hamur/adapter-solid"

export const reads = { boom: read(loadBoom) }

export default function Boom() {
  return (
    <main>
      <h1>Never</h1>
    </main>
  )
}
