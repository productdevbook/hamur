import { Component, input, linkedSignal } from "@angular/core"

@Component({
  template: `<button type="button" id="k70-counter" (click)="count.set(count() + 1)">K70 counter {{ count() }}</button>`,
})
export default class Counter {
  readonly start = input.required<number>()
  readonly count = linkedSignal(() => this.start())
}
