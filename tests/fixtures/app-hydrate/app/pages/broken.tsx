import { read } from "@hamur/adapter-react"

function fail(): string {
  throw new Error("broken")
}

export const reads = { broken: read(fail) }

export default function Broken() {
  return <h1>Broken APP_HYDRATE_BROKEN</h1>
}
