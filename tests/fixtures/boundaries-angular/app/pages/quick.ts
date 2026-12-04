import { Component } from "@angular/core"
import { Link } from "@hamur/adapter-angular"

export const meta = { layout: "counter" }

@Component({
  imports: [Link],
  template: `<main>
    <h1>Quick page</h1>
    <a hamurLink="/slow">Slow</a>
    <a hamurLink="/brisk">Brisk</a>
  </main>`,
})
export default class Quick {}
