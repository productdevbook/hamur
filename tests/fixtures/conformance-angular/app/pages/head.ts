import { Component } from "@angular/core"
import { injectHead } from "@hamur/adapter-angular"

@Component({
  template: `<main>
    <h1>Head</h1>
  </main>`,
})
export default class Head {
  constructor() {
    injectHead({
      title: "Head",
      titleTemplate: "%s · Conformance",
      meta: [{ name: "description", content: "Conformance head" }],
      htmlAttrs: { lang: "tr" },
    })
  }
}
