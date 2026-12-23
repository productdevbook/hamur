import { Component } from "@angular/core"
import { Link, injectData, read } from "@hamur/adapter-angular"
import { k78Go } from "#server"

export const reads = { user: read(k78Go) }

@Component({
  imports: [Link],
  template: `<main>
    <h1>K78 load redirect page</h1>
    <p>Data: {{ json(data()) }}</p>
    <p><a hamurLink="/k78">K78 hub</a></p>
  </main>`,
})
export default class K78Loadgo {
  readonly data = injectData(reads)

  json(value: unknown): string {
    return JSON.stringify(value)
  }
}
