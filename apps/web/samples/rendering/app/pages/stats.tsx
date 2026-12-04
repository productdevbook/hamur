import { Await, useData } from "@hamur/adapter-react"

export default function Stats() {
  const stats = useData<Promise<{ visits: number }>>()
  return (
    <main>
      <h1>Stats</h1>
      <Await resolve={stats} fallback={<p>Counting</p>}>
        {({ visits }) => <p>{`${visits} visits`}</p>}
      </Await>
    </main>
  )
}
