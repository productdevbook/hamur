import { Component, signal } from "@angular/core"
import { Fields } from "fields-package"

@Component({
  selector: "define-fields-example",
  imports: [Fields],
  template: `
    <button type="button" id="fields-count" (click)="count.set(count() + 1)">Count {{ count() }}</button>
    <fields-label />
  `,
})
export default class Example {
  protected readonly count = signal(0)
}
