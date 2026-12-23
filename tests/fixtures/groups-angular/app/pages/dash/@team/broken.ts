import { Component } from "@angular/core"
import { loadDashTeamBroken } from "#server"
import { read } from "hamur/app"

export const reads = { dashTeamBroken: read(loadDashTeamBroken) }

@Component({ template: `<p>Team Broken</p>` })
export default class TeamBroken {}
