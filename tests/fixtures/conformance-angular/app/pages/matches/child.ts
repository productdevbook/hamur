import { Component } from "@angular/core"
import { read } from "@hamur/adapter-angular"
import { loadMatchesChild } from "#server"

export const meta = { layout: "matches" }

export const reads = { matchesChild: read(loadMatchesChild) }

@Component({ template: `<p>Matches child page</p>` })
export default class MatchesChild {}
