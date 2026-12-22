import { Component } from "@angular/core"
import { loadDashFatal } from "#server"
import { read } from "@hamur/adapter-angular"

export const reads = { dashFatal: read(loadDashFatal) }

@Component({ template: `<h1>K61 fatal</h1>` })
export default class Fatal {}
