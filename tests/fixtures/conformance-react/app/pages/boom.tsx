import { loadBoom } from "#server"
import { read } from "@hamur/adapter-react"

export const reads = { boom: read(loadBoom) }

export default function Boom() {
  return (
    <main>
      <h1>Boom</h1>
    </main>
  )
}
