import { Component } from "@angular/core"
import { Link, injectData, read } from "@hamur/adapter-angular"
import { k78Whoami } from "#server"

export const reads = { user: read(k78Whoami) }

@Component({
  imports: [Link],
  template: `<main>
    <h1>K78 load page</h1>
    <p>Data: {{ json(data()) }}</p>
    <p><a hamurLink="/k78">K78 hub</a></p>
  </main>`,
})
export default class K78Load {
  readonly data = injectData(reads)

  json(value: unknown): string {
    return JSON.stringify(value)
  }
}
