import { Component, computed } from "@angular/core"
import { Link, injectRoute } from "@hamur/adapter-angular"
import { MarkdownRenderer } from "@hamur/adapter-angular/markdown"
import { ContentRenderer } from "@hamur/content/angular"
import type { MdRoot } from "hamur/markdown"
import "../assets/run-time-components.css"

const documents: Record<string, MdRoot> = {
  none: ["root", {}],
  next: ["root", {}, ["p", {}, "Next ", ["badge", { color: "green" }, "New"], " document."]],
  first: [
    "root",
    {},
    [
      "alert",
      { type: "info" },
      ["template", { slot: "title" }, ["p", {}, "Heads up"]],
      ["p", {}, "Count ", ["tally", { label: "Tally" }], " here."],
    ],
    ["p", {}, "Unknown ", ["gone", {}, "kept text"], "."],
  ],
}
const own: MdRoot = ["root", {}, ["p", {}, "Own ", ["badge", { color: "red" }, "Mine"], " badge."]]

@Component({ template: `<em data-own=""><ng-content /></em>` })
class OwnBadge {}

@Component({
  imports: [ContentRenderer, Link, MarkdownRenderer],
  template: `<main>
    <h1>Run-time components</h1>
    <hamur-content [value]="value()" />
    <hamur-markdown [value]="own" [components]="components" />
    <a hamurLink="/run-time-components">First document</a>
    <a hamurLink="/run-time-components?doc=next">Next document</a>
    <a hamurLink="/about">Runtime about</a>
  </main>`,
})
export default class RunTimeComponents {
  private readonly route = injectRoute()
  protected readonly value = computed(() => documents[String(this.route().query.doc ?? "first")]!)
  protected readonly own = own
  protected readonly components = { badge: OwnBadge }
}
