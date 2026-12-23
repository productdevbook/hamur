import { Component, computed } from "@angular/core"
import { injectData, read } from "@hamur/adapter-angular"
import { k78Row } from "#server"

export const reads = { k78Row: read(k78Row, { chain: "b" }) }

@Component({
  template: `<main>
    <h1>K78 chain b</h1>
    <p>Data: {{ json(data()) }}</p>
  </main>`,
})
export default class K78ChainB {
  private readonly loaded = injectData(reads)
  readonly data = computed(() => this.loaded().k78Row)

  json(value: unknown): string {
    return JSON.stringify(value)
  }
}
