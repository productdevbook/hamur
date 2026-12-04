import { Component, input, linkedSignal } from "@angular/core"

@Component({
  template: `<button type="button" (click)="count.set(count() + 1)">Likes {{ count() }}</button>`,
})
export default class Counter {
  readonly start = input.required<number>()
  readonly count = linkedSignal(() => this.start())
}
