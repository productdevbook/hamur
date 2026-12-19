import { Link, useRoute } from "@hamur/adapter-html"
import { MarkdownRenderer } from "@hamur/adapter-html/markdown"
import { ContentRenderer } from "@hamur/content/html"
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

const ownBadge = ({ children = "" }: { children?: string }): string => `<em data-own="">${children}</em>`

export default function Page(): string {
  const route = useRoute()
  const value = documents[String(route.query.doc ?? "first")]!
  return `<main><h1>Run-time components</h1>${ContentRenderer({ value })}${MarkdownRenderer({ value: own, components: { badge: ownBadge } })}${Link({ to: "/run-time-components", children: "First document" })} ${Link({ to: "/run-time-components?doc=next", children: "Next document" })} ${Link({ to: "/about", children: "Runtime about" })}</main>`
}
