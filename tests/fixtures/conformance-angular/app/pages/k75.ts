import { Component } from "@angular/core"
import { injectAsyncData } from "@hamur/adapter-angular"
import { k75Hello } from "#server"

@Component({
  template: `<main>
    <h1>K75</h1>
    <p>Hello: {{ data.value()?.hello ?? "loading" }}</p>
    <button type="button" (click)="data.refresh()">Refresh</button>
  </main>`,
})
export default class K75 {
  readonly data = injectAsyncData(k75Hello, { name: "world" })
}
