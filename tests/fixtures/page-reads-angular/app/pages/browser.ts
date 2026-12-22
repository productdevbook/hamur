import { Component } from "@angular/core"
import { injectData, read } from "@hamur/adapter-angular"
import { getVisit } from "#server"

export const meta = { ssr: false, layout: false }

export const reads = { visit: read(getVisit) }

document.documentElement.dataset.browser = "loaded"

@Component({
  template: `<main>
    <h1>Browser</h1>
    <p>Visit {{ data().visit.run }} of the browser</p>
  </main>`,
})
export default class Browser {
  readonly data = injectData(reads)
}
