import { Component, computed } from "@angular/core"
import { injectData, injectDeferred, read } from "@hamur/adapter-angular"
import { loadDeferredFail, loadDeferredFailSlow } from "#server"

export const reads = {
  deferredFail: read(loadDeferredFail),
  slow: read(loadDeferredFailSlow, undefined, { lazy: true }),
}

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
  private readonly loaded = injectData(reads)
  readonly data = computed(() => ({ ...this.loaded().deferredFail, slow: this.loaded().slow }))
  readonly slow = injectDeferred(this.data().slow)
}
