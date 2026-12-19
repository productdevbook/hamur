import { Component } from "@angular/core"
import { Link } from "@hamur/adapter-angular"
import { ContentRenderer } from "@hamur/content/angular"
import type { MdRoot } from "hamur/markdown"

const body: MdRoot = [
  "root",
  {},
  ["h2", { id: "intro" }, "Intro"],
  ["p", {}, "See ", ["a", { href: "/about" }, "Content about"], " and ", ["strong", {}, "bold"], "."],
  ["pre", { language: "ts", filename: "a.ts", highlights: [1, 3] }, ["code", {}, "let a = 1;"]],
]

@Component({
  imports: [ContentRenderer, Link],
  template: `<main>
    <h1>Content renderer</h1>
    <hamur-content [value]="value" />
    <a hamurLink="/run-time-components">Run-time components</a>
  </main>`,
})
export default class ContentRendererPage {
  protected readonly value = body
}
