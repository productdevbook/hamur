import { Component, input } from "@angular/core"

@Component({ selector: "chart-view", template: `<p>Chart {{ data() }} {{ label() }}</p>` })
export default class Chart {
  readonly data = input.required<number>()
  readonly label = input("none", { alias: "caption" })
}
