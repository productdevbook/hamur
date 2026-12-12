import { Component, input, linkedSignal } from "@angular/core"

@Component({
  template: `<button type="button" id="own-angular" data-marker="marker-own-angular" (click)="count.set(count() + 1)">
    Own angular {{ count() }}
  </button>`,
})
export default class Own {
  readonly start = input.required<number>()
  readonly count = linkedSignal(() => this.start())
}
