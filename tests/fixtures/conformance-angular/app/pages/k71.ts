import { Component } from "@angular/core"
import { injectAction, injectAsyncData } from "@hamur/adapter-angular"
import { k71Add, k71AddFresh, k71List } from "#server"

@Component({
  template: `<main>
    <h1>K71</h1>
    <ul>
      @for (note of data.value() ?? []; track $index) {
        <li>{{ note }}</li>
      }
    </ul>
    <p>Notes: {{ (data.value() ?? []).length }}</p>
    <button type="button" (click)="add.run('plain')">Add note</button>
    <button type="button" (click)="fresh.run('fresh')">Add fresh note</button>
  </main>`,
})
export default class K71 {
  readonly data = injectAsyncData(k71List)
  readonly add = injectAction(k71Add)
  readonly fresh = injectAction(k71AddFresh)
}
