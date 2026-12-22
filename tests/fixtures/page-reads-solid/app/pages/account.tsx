import { read, useData } from "@hamur/adapter-solid"
import { getMe } from "#server"

export const meta = { layout: false }

export const reads = { me: read(getMe) }

export default function Account() {
  const data = useData(reads)
  return (
    <main>
      <h1>{`Account of ${data().me.user}`}</h1>
    </main>
  )
}
