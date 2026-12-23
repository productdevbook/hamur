import { Component } from "@angular/core"
import { injectData, injectHead, injectResponseHeader, param, read } from "@hamur/adapter-angular"
import { getRate } from "#server"

export const meta = { layout: false }

export const reads = { rate: read(getRate, { id: param("id") }) }

@Component({
  template: `<main>
    <h1>{{ data().rate.title }}</h1>
  </main>`,
})
export default class Rate {
  readonly data = injectData(reads)

  constructor() {
    injectHead(() => ({ title: this.data().rate.title }))
    injectResponseHeader("cache-control").set(`public, max-age=${this.data().rate.maxAge}`)
  }
}
