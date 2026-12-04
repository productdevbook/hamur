import { Component } from "@angular/core"
import { Link, injectState } from "@hamur/adapter-angular"

@Component({
  imports: [Link],
  template: `<main>
    <h1>State: {{ greeting() }}</h1>
    <button type="button" (click)="greeting.set('client')">Set client</button>
    <nav>
      <a hamurLink="/">Home</a>
    </nav>
  </main>`,
})
export default class State {
  readonly greeting = injectState("greeting", () => "server")
}
