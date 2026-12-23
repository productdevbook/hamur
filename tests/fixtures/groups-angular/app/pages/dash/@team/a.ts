import { Component } from "@angular/core"
import { injectData, read } from "@hamur/adapter-angular"

function readTeam() {
  return { note: "slot a data" }
}

export const reads = { team: read(readTeam) }

@Component({ template: `<p>Team A {{ data().team.note }}</p>` })
export default class TeamA {
  readonly data = injectData(reads)
}
