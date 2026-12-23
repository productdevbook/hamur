import { Component } from "@angular/core"
import { loadK61Broken } from "#server"
import { read } from "@hamur/adapter-angular"

export const reads = { k61Broken: read(loadK61Broken) }

@Component({ template: `<h1>K61 broken ok</h1>` })
export default class Broken {}
