import { Component } from "@angular/core"
import { ContentRenderer } from "@hamur/content/angular"
import type { MdRoot } from "hamur/markdown"

const body: MdRoot = [
  "root",
  {},
  ["h2", { id: "intro" }, "Intro"],
  ["p", {}, "See ", ["a", { href: "/about" }, "Content about"], " and ", ["strong", {}, "bold"], "."],
  ["pre", { language: "ts", filename: "a.ts", highlights: [1, 3] }, ["code", {}, "let a = 1;"]],
]
const entry = { collection: "notes", id: "intro", body } as never

@Component({
  imports: [ContentRenderer],
  template: `<main>
    <h1>Content entry</h1>
    <hamur-content [value]="value" />
  </main>`,
})
export default class ContentEntry {
  protected readonly value = entry
}
