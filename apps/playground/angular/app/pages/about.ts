import { Component } from "@angular/core"
import { Link, injectRoute } from "@hamur/adapter-angular"

@Component({
  imports: [Link],
  template: `<main>
    <h1>About</h1>
    <p>Route: {{ route().path }}</p>
    <nav>
      <a hamurLink="/">Home</a>
    </nav>
  </main>`,
})
export default class About {
  readonly route = injectRoute()
}
