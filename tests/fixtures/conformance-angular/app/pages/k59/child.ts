import { Component } from "@angular/core"
import { read } from "@hamur/adapter-angular"
import { loadK59Child } from "#server"

export const meta = { layout: "k59" }

export const reads = { k59Child: read(loadK59Child) }

@Component({ template: `<p>K59 child page</p>` })
export default class K59Child {}
