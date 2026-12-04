import { Component } from "@angular/core"
import { setResponseStatus } from "@hamur/adapter-angular"

@Component({
  template: `<main>
    <h1>Gone</h1>
  </main>`,
})
export default class Gone {
  constructor() {
    setResponseStatus(404)
  }
}
