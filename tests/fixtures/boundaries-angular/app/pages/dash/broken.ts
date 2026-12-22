import { Component } from "@angular/core"
import { loadBroken } from "#server"
import { read } from "hamur/app"

export const reads = { broken: read(loadBroken) }

@Component({ template: `<h1>Broken page ok</h1>` })
export default class Broken {}
