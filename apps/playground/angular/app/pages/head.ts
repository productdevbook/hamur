import { Component } from "@angular/core"
import { Link, injectHead } from "@hamur/adapter-angular"

@Component({
  imports: [Link],
  template: `<main>
    <h1>Head</h1>
    <p>The tab title is "Head page · Hamur Angular": the page wins over the layout's "Layout".</p>
    <nav>
      <a hamurLink="/">Home</a>
    </nav>
  </main>`,
})
export default class Head {
  constructor() {
    injectHead({ title: "Head page" })
  }
}
