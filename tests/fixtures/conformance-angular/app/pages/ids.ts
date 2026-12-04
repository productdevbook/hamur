import { Component } from "@angular/core"
import { injectId } from "@hamur/adapter-angular"

@Component({
  template: `<main>
    <h1>Ids</h1>
    <label [attr.for]="id">Name</label>
    <input [id]="id" />
    <label [attr.for]="other">Email</label>
    <input [id]="other" />
  </main>`,
})
export default class Ids {
  readonly id = injectId()
  readonly other = injectId()
}
