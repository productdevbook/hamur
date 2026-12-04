import { Component, input } from "@angular/core"
import { injectHead } from "@hamur/adapter-angular"

@Component({ selector: "k67-child", template: `<p id="k67-child">{{ text() }}</p>` })
export default class K67Child {
  readonly text = input.required<string>()

  constructor() {
    injectHead({ meta: [{ name: "k67-child", content: "set" }] })
  }
}
