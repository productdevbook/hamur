import { read, useData } from "@hamur/adapter-html"

function readTeam() {
  return { note: "slot a data" }
}

export const reads = { team: read(readTeam) }

export default function TeamA(): string {
  return `<p>Team A ${useData(reads).team.note}</p>`
}
