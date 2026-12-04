import { Component } from "@angular/core"
import { injectData, injectDeferred } from "@hamur/adapter-angular"

@Component({
  template: `<main>
    <h1>K68 deferred fail</h1>
    @if (slow.hasValue()) {
      <p id="k68-slow">K68 slow: {{ slow.value() }}</p>
    } @else if (slow.error()) {
      <p id="k68-error">K68 error</p>
    } @else {
      <p id="k68-waiting">K68 waiting</p>
    }
  </main>`,
})
export default class DeferredFail {
  readonly data = injectData<{ slow: Promise<number> }>()
  readonly slow = injectDeferred(this.data().slow)
}
