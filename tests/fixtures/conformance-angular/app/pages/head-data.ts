import { Component } from "@angular/core"
import { injectFetch, injectHead, injectSeoMeta } from "@hamur/adapter-angular"

@Component({
  template: `<main>
    <p>Head data: {{ data.value() ?? "none" }}</p>
  </main>`,
})
export default class HeadData {
  readonly data = injectFetch<number>("/api/n")

  constructor() {
    injectHead(() => ({ title: `Data ${this.data.value() ?? "none"}` }))
    injectSeoMeta(() => ({ description: `seo-${this.data.value() ?? "none"}` }))
  }
}
