import { Component, computed } from "@angular/core"
import { Link, injectData, read } from "@hamur/adapter-angular"
import { loadK80 } from "#server"

export const reads = { k80: read(loadK80) }

@Component({
  imports: [Link],
  template: `<main>
    <h1>K80</h1>
    <p>{{ line() }}</p>
    <p><a hamurLink="/k80?again=1">K80 again</a></p>
  </main>`,
})
export default class K80 {
  readonly data = injectData(reads)
  readonly line = computed(() => {
    const value = this.data().k80
    return `K80 user: ${value.user} · ${value.greeting} · set on ${value.side}`
  })
}
