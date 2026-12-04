import { Component } from "@angular/core"
import { injectAsyncData } from "@hamur/adapter-angular"
import { k73GoAway } from "#server"

@Component({
  template: `<main>
    <h1>K73</h1>
    <p>Data: {{ data.value() ?? "none" }}</p>
  </main>`,
})
export default class K73 {
  readonly data = injectAsyncData(k73GoAway)
}
