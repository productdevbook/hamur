import { Component } from "@angular/core"
import { injectResponseHeader } from "@hamur/adapter-angular"

@Component({
  template: `<main>
    <h1>Response</h1>
  </main>`,
})
export default class ResponsePage {
  constructor() {
    injectResponseHeader("x-a").set("1")
    injectResponseHeader("set-cookie").set("c321=1; Path=/")
  }
}
