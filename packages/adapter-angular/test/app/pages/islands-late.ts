import { Component, PendingTasks, inject, signal } from "@angular/core"
import { Island } from "../../../src/index.ts"
import Tally from "../components/Tally.ts"

@Component({
  imports: [Island],
  template: `<main>
    @if (ready()) {
      <hamur-island [component]="tally" [props]="{ label: 'Late' }" />
    }
    <hamur-island [component]="tally" [props]="{ label: 'Plain' }" />
  </main>`,
})
export default class IslandsLate {
  readonly tally = Tally
  readonly ready = signal(false)

  constructor() {
    const done = inject(PendingTasks).add()
    setTimeout(() => {
      this.ready.set(true)
      done()
    }, 20)
  }
}
