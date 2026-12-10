import { Component } from "@angular/core"
import { Island } from "@hamur/adapter-angular"
import First from "#app/islands/react/Counter"
import Second from "#app/islands/vue/Counter"

@Component({
  imports: [Island],
  template: `<main>
    <h1>Other</h1>
    <hamur-island [component]="first" [props]="{ start: 11, label: 'React' }" />
    <hamur-island [component]="second" [props]="{ start: 12, label: 'Vue' }" />
  </main>`,
})
export default class Other {
  readonly first = First
  readonly second = Second
}
