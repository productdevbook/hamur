import { Component } from "@angular/core"
import { Link, injectHead } from "@hamur/adapter-angular"

export const meta = { layout: "styled" }

@Component({
  imports: [Link],
  template: `<main>
    <h1>Styled two</h1>
    <p><a hamurLink="/styled">Styled one</a></p>
  </main>`,
})
export default class StyledTwo {
  constructor() {
    injectHead({ title: "Styled two", meta: [{ name: "description", content: "Styled two page" }] })
  }
}
