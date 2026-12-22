import { read, useData } from "@hamur/adapter-preact"
import { getMe } from "#server"

export const meta = { layout: false }

export const reads = { me: read(getMe) }

export default function Account() {
  const { me } = useData(reads)
  return (
    <main>
      <h1>{`Account of ${me.user}`}</h1>
    </main>
  )
}
