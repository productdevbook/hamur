import { Component } from "@angular/core"
import { Link, injectHead } from "@hamur/adapter-angular"

@Component({
  imports: [Link],
  template: `<main>
    <h1>Home</h1>
    <a hamurLink="/">Home</a>
    <a hamurLink="/about">About</a>
    <a hamurLink="/bare">Bare</a>
    <a hamurLink="/?view=a">View a</a>
    <a hamurLink="/?view=b">View b</a>
    <a hamurLink="/client-error">Client error</a>
  </main>`,
})
export default class Home {
  constructor() {
    injectHead({ title: "Home" })
  }
}
