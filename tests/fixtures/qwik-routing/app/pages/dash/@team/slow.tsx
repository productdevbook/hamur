import { component$ } from "@qwik.dev/core"
import { read, useData } from "@hamur/adapter-qwik"

async function readTeam() {
  await new Promise((resolve) => setTimeout(resolve, 1000))
  return { note: "slot slow data" }
}

export const reads = { team: read(readTeam) }

export default component$(() => {
  const data = useData(reads)
  return <p>{`Team Slow ${data.value.team.note}`}</p>
})
