import { Component } from "@angular/core"
import { injectAction } from "@hamur/adapter-angular"
import { saveSubmit } from "#server"

@Component({
  template: `<main>
    <h1>Submit</h1>
    <button type="button" (click)="save.run({ title: 'json' })">Submit JSON</button>
    <p>Saved: {{ save.state()?.saved ?? "none" }}</p>
  </main>`,
})
export default class Submit {
  readonly save = injectAction(saveSubmit)
}
