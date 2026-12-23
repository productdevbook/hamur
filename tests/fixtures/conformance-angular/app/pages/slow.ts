import { Component } from "@angular/core"
import { loadK61Slow } from "#server"
import { read } from "@hamur/adapter-angular"

export const reads = { k61Slow: read(loadK61Slow) }

@Component({ template: `<h1 id="slow">K61 slow</h1>` })
export default class Slow {}
