import { Component, computed } from "@angular/core"
import { injectData, injectDeferred, read } from "@hamur/adapter-angular"
import type { PageMeta } from "hamur/app"
import { loadDeferred, loadDeferredSlow } from "#server"

export const reads = { deferred: read(loadDeferred), slow: read(loadDeferredSlow, undefined, { lazy: true }) }

export const meta = { rules: { stream: true } } satisfies PageMeta

@Component({
  template: `<main>
    <h1>K68 deferred</h1>
    <p id="k68-fast">K68 fast: {{ data().fast }}</p>
    @if (slow.hasValue()) {
      <p id="k68-slow">K68 slow: {{ slow.value() }}</p>
    } @else {
      <p id="k68-waiting">K68 waiting</p>
    }
  </main>`,
})
export default class Deferred {
  private readonly loaded = injectData(reads)
  readonly data = computed(() => ({ ...this.loaded().deferred, slow: this.loaded().slow }))
  readonly slow = injectDeferred(this.data().slow)
}
