import { Component, input } from "@angular/core"

@Component({ selector: "chart-legend", template: "{{ title() }}" })
class Legend {
  readonly title = input("")
}

@Component({
  imports: [Legend],
  selector: "chart-view",
  template: `<chart-legend /><p>Chart {{ data() }} {{ label() }}</p>`,
})
export default class Chart {
  readonly data = input.required<number>()
  readonly label = input("none", { alias: "caption" })
}
