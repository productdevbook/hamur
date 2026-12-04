import { Component, signal } from "@angular/core"

@Component({
  template: `<button type="button" id="k70-only" (click)="count.set(count() + 1)">K70 only {{ count() }}</button>`,
})
export default class Only {
  readonly count = signal(0)
}
