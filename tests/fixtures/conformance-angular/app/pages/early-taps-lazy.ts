import { Component, signal } from "@angular/core"
import { EarlyPart } from "../components/EarlyPart.ts"

@Component({
  imports: [EarlyPart],
  template: `<main>
    <h1>Early taps lazy</h1>
    <button id="first" type="button" (click)="first.set(first() + 1)">First</button>
    <p id="out">first: {{ first() }}</p>
    @defer (hydrate on interaction) {
      <early-part />
    }
  </main>`,
})
export default class EarlyTapsLazy {
  readonly first = signal(0)
}
