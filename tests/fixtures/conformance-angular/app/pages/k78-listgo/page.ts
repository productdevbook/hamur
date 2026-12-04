import { Component } from "@angular/core"
import { Link } from "@hamur/adapter-angular"

@Component({
  imports: [Link],
  template: `<main>
    <h1>K78 list redirect page</h1>
    <p><a hamurLink="/k78">K78 hub</a></p>
  </main>`,
})
export default class K78ListgoPage {}
