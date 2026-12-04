import { Component } from "@angular/core"
import { Link, injectHead } from "@hamur/adapter-angular"

@Component({
  imports: [Link],
  template: `<main>
    <h1>About</h1>
    <p>Edit <code>app/pages/about.ts</code> and save to see this page change.</p>
    <a hamurLink="/">Home</a>
  </main>`,
})
export default class About {
  constructor() {
    injectHead({ title: "About" })
  }
}
