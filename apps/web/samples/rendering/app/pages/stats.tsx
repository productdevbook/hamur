import { Await, read, useData } from "@hamur/adapter-react"
import { getVisits } from "#server"

export const reads = { stats: read(getVisits, undefined, { lazy: true }) }

export default function Stats() {
  const { stats } = useData(reads)
  return (
    <main>
      <h1>Stats</h1>
      <Await resolve={stats} fallback={<p>Counting</p>}>
        {({ visits }) => <p>{`${visits} visits`}</p>}
      </Await>
    </main>
  )
}
