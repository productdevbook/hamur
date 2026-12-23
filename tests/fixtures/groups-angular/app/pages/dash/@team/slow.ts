import { Component } from "@angular/core"
import { injectData, read } from "@hamur/adapter-angular"
import { loadDashTeamSlow } from "#server"

export const reads = { dashTeamSlow: read(loadDashTeamSlow) }

@Component({ template: `<p>Team Slow {{ data().dashTeamSlow.note }}</p>` })
export default class TeamSlow {
  readonly data = injectData(reads)
}
