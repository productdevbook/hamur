import { read, useData } from "@hamur/adapter-preact"

function readTeam() {
  return { note: "slot a data" }
}

export const reads = { team: read(readTeam) }

export default function TeamA() {
  return <p>{`Team A ${useData(reads).team.note}`}</p>
}
