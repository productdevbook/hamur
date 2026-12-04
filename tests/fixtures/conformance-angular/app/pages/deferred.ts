import { Component } from "@angular/core"
import { injectData, injectDeferred } from "@hamur/adapter-angular"
import type { PageMeta } from "hamur/app"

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
  readonly data = injectData<{ fast: number; slow: Promise<number> }>()
  readonly slow = injectDeferred(this.data().slow)
}
