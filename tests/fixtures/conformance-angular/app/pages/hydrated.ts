import { Component } from "@angular/core"
import { injectHydrated } from "@hamur/adapter-angular"

@Component({
  template: `<main>
    <h1>Hydrated</h1>
    <button [disabled]="!hydrated()">Ready</button>
  </main>`,
})
export default class Hydrated {
  readonly hydrated = injectHydrated()
}
