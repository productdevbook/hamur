import { Component } from "@angular/core"
import { Link } from "@hamur/adapter-angular"
import k78auth401 from "../middleware/k78auth401.ts"

export const meta = { middleware: [k78auth401] }

@Component({
  imports: [Link],
  template: `<main>
    <h1>K78 route 401 page</h1>
    <p><a hamurLink="/k78">K78 hub</a></p>
  </main>`,
})
export default class K78Route401 {}
