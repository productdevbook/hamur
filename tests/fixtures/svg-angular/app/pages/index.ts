import { Component } from "@angular/core"
import { Link } from "@hamur/adapter-angular"

@Component({
  imports: [Link],
  template: `<main>
    <h1>Home</h1>
    <a hamurLink="/svg">SVG page</a>
  </main>`,
})
export default class Home {}
