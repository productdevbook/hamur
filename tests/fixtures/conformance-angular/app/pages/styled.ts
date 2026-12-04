import { Component } from "@angular/core"
import { Link, injectHead } from "@hamur/adapter-angular"

export const meta = { layout: "styled" }

@Component({
  imports: [Link],
  template: `<main>
    <h1>Styled one</h1>
    <p><a hamurLink="/styled-two">Styled two</a></p>
  </main>`,
})
export default class StyledOne {
  constructor() {
    injectHead({ title: "Styled one", meta: [{ name: "description", content: "Styled one page" }] })
  }
}
