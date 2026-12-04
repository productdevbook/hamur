import { Component, signal } from "@angular/core"
import { injectHead, injectRoute } from "@hamur/adapter-angular"

@Component({
  template: `<main>
    <h1>angular-basic</h1>
    <p>Route: {{ route().path }}</p>
    <button type="button" (click)="count.set(count() + 1)">Count {{ count() }}</button>
  </main>`,
})
export default class Home {
  readonly count = signal(0)
  readonly route = injectRoute()

  constructor() {
    injectHead({ title: "Home" })
  }
}
