import { Component } from "@angular/core"
import { Link, injectData, read } from "@hamur/adapter-angular"
import { getVisit } from "#server"

export const meta = { layout: false }

export const reads = { visit: read(getVisit) }

@Component({
  imports: [Link],
  template: `<main>
    <h1>Twin</h1>
    <p>Visit {{ data().visit.run }} of the twin</p>
    <a hamurLink="/twin/b">Other twin</a>
  </main>`,
})
export default class Twin {
  readonly data = injectData(reads)
}
