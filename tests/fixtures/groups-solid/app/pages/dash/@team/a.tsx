import { read, useData } from "@hamur/adapter-solid"

function readTeam() {
  return { note: "slot a data" }
}

export const reads = { team: read(readTeam) }

export default function TeamA() {
  const data = useData(reads)
  return <p>{`Team A ${data().team.note}`}</p>
}
