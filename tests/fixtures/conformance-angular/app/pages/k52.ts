import { Component } from "@angular/core"
import { injectFetch, read } from "@hamur/adapter-angular"
import { loadK52 } from "#server"

export const reads = { k52: read(loadK52) }

@Component({
  template: `<main>
    <h1>K52</h1>
    <p>K52 data: {{ data.value()?.k52 ?? "loading" }}</p>
  </main>`,
})
export default class K52 {
  readonly data = injectFetch<{ k52: string }>("/api/k52")
}
