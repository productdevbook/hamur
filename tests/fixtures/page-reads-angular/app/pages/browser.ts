import { Component } from "@angular/core"
import { read } from "@hamur/adapter-angular"
import { getVisit } from "#server"

export const meta = { ssr: false, layout: false }

export const reads = { visit: read(getVisit) }

document.documentElement.dataset.browser = "loaded"

@Component({
  template: `<main><h1>Browser</h1></main>`,
})
export default class Browser {}
