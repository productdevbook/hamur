import { Await, read, useData } from "@hamur/adapter-react"
import { getHours } from "#server"

export const meta = { rules: { prerender: "shell" } }

export const reads = { hours: read(getHours, undefined, { lazy: true }) }

export default function Visit() {
  const { hours } = useData(reads)
  return (
    <main>
      <h1>Visit</h1>
      <Await resolve={hours} fallback={<p id="hours-fallback">Loading the hours</p>}>
        {(text) => <p id="hours">{text}</p>}
      </Await>
    </main>
  )
}
