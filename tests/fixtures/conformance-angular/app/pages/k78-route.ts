import { Component } from "@angular/core"
import { Link } from "@hamur/adapter-angular"
import k78auth from "../middleware/k78auth.ts"

export const meta = { middleware: [k78auth] }

@Component({
  imports: [Link],
  template: `<main>
    <h1>K78 route page</h1>
    <p><a hamurLink="/k78">K78 hub</a></p>
  </main>`,
})
export default class K78Route {}
