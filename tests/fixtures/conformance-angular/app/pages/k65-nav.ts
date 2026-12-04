import { Component } from "@angular/core"
import { Link, injectHead } from "@hamur/adapter-angular"

@Component({
  imports: [Link],
  template: `<main>
    <h1>K65 nav</h1>
    <p><a hamurLink="/about">K65 go about</a></p>
    <p><a hamurLink="/k65-nav#k65-target">K65 go target</a></p>
    <p id="k65-target">K65 target text</p>
  </main>`,
})
export default class K65Nav {
  constructor() {
    injectHead({ title: "K65 nav" })
  }
}
