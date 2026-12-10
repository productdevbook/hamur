import { Component, signal } from "@angular/core"
import { Island } from "@hamur/adapter-angular"
import Counter from "#app/islands/react/Counter"
import ReactBroken from "#app/islands/react/Broken"
import VueBroken from "#app/islands/vue/Broken"

@Component({
  imports: [Island],
  template: `<main>
    <h1>Failing</h1>
    <button type="button" id="page-counter" (click)="count.set(count() + 1)">Page {{ count() }}</button>
    <hamur-island [component]="counter" [props]="{ start: 1, label: 'React' }" />
    <hamur-island [component]="reactBroken" [props]="{}" />
    <hamur-island [component]="vueBroken" [props]="{}" />
  </main>`,
})
export default class Failing {
  readonly counter = Counter
  readonly reactBroken = ReactBroken
  readonly vueBroken = VueBroken
  readonly count = signal(0)
}
