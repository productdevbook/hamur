import { Component } from "@angular/core"
import { injectAction, injectAsyncData } from "@hamur/adapter-angular"
import { can } from "hamur/app"
import { k81Read, k81Toggle } from "#server"

@Component({
  template: `<main>
    <h1>K81</h1>
    <p>K81 note: {{ data.value() ?? "none" }}</p>
    <p>K81 locked: {{ toggle.state() ?? "none" }}</p>
    @if (allowed()) {
      <p><button type="button">K81 Rename</button></p>
    }
    <p><button type="button" (click)="toggle.run()">K81 Toggle lock</button></p>
  </main>`,
})
export default class K81 {
  readonly data = injectAsyncData(k81Read)
  readonly toggle = injectAction(k81Toggle)

  allowed(): boolean {
    return can("update", { type: "Document", id: "k81" })
  }
}
