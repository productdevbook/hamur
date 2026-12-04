import { Component } from "@angular/core"
import { Link } from "@hamur/adapter-angular"

@Component({
  imports: [Link],
  template: `<main>
    <h1>K68 nav</h1>
    <p><a hamurLink="/deferred">K68 go deferred</a></p>
  </main>`,
})
export default class K68Nav {}
