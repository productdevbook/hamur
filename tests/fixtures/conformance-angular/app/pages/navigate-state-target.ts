import { Component } from "@angular/core"
import { injectRoute } from "@hamur/adapter-angular"

@Component({
  template: `<main>
    <h1>Navigate state target</h1>
    <p>State from: {{ route().state['from'] ?? "none" }}</p>
  </main>`,
})
export default class NavigateStateTarget {
  readonly route = injectRoute()
}
