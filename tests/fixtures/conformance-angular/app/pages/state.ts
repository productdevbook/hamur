import { Component } from "@angular/core"
import { injectState } from "@hamur/adapter-angular"

@Component({
  template: `<main>
    <h1>State: {{ greeting() }}</h1>
  </main>`,
})
export default class State {
  readonly greeting = injectState("greeting", () => "server")
}
