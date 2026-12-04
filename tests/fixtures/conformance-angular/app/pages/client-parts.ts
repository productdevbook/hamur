import { Component } from "@angular/core"
import { DevOnly } from "@hamur/adapter-angular"

/** `ClientOnly` is `@defer (on immediate)` with its fallback as the placeholder; `DevOnly` has no fallback, so the page writes it beside. */
@Component({
  imports: [DevOnly],
  template: `<main>
    <h1>Client parts</h1>
    @defer (on immediate) {
      <p>client-children</p>
    } @placeholder {
      <p>client-fallback</p>
    }
    <p *hamurDevOnly>DEVONLY_MARKER_C610</p>
    @if (!dev) {
      <p>dev-fallback</p>
    }
  </main>`,
})
export default class ClientParts {
  readonly dev = (import.meta as { dev?: boolean }).dev === true
}
