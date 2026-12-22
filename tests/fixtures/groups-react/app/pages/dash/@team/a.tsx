import { read, useData } from "@hamur/adapter-react"

function readTeam() {
  return { note: "slot a data" }
}

export const reads = { team: read(readTeam) }

export default function TeamA() {
  return <p>{`Team A ${useData(reads).team.note}`}</p>
}
