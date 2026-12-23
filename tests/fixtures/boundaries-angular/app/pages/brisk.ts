import { Component } from "@angular/core"
import { loadBrisk } from "#server"
import { read } from "hamur/app"

export const reads = { brisk: read(loadBrisk) }

export const meta = { layout: "counter" }

@Component({ template: `<h1 id="brisk">Brisk page</h1>` })
export default class Brisk {}
