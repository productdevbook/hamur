import { Component } from "@angular/core"
import { loadSlow } from "#server"
import { read } from "hamur/app"

export const reads = { slow: read(loadSlow) }

export const meta = { layout: "counter" }

@Component({ template: `<h1 id="slow">Slow page</h1>` })
export default class Slow {}
