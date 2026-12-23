import { Component } from "@angular/core"
import { read } from "@hamur/adapter-angular"
import { loadDashRedirects } from "#server"

export const reads = { dashRedirects: read(loadDashRedirects) }

@Component({ template: `<h1>K61 redirects</h1>` })
export default class Redirects {}
