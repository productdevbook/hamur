import { Component } from "@angular/core"
import { Link, injectData } from "@hamur/adapter-angular"
import { reads } from "../../layouts/shelf.ts"

export const meta = { layout: "shelf" }

@Component({
  imports: [Link],
  template: `<main>
    <h1>First shelf</h1>
    <p>Visit {{ data().visit.run }} of the shelf</p>
    <a hamurLink="/shelf/second">Second</a>
  </main>`,
})
export default class FirstShelf {
  readonly data = injectData(reads)
}
