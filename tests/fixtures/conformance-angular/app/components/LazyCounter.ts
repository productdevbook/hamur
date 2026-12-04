import { Component, afterNextRender, inject, input, linkedSignal } from "@angular/core"
import { HYDRATED_CALLS } from "../hydrated-calls.ts"

Object.assign(globalThis, { __lazyCounterLoaded: true })

@Component({
  selector: "lazy-counter",
  template: `<button type="button" (click)="count.set(count() + 1)">lazy-count: {{ count() }}</button>`,
})
export class LazyCounter {
  readonly start = input.required<number>()
  readonly count = linkedSignal(() => this.start())
  private readonly hydrated = inject(HYDRATED_CALLS, { optional: true })

  constructor() {
    afterNextRender(() => this.hydrated?.())
  }
}
