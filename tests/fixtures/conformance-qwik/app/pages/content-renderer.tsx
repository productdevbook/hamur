import { component$ } from "@qwik.dev/core"
import { Link } from "@hamur/adapter-qwik"
import { ContentRenderer } from "@hamur/content/qwik"
import type { MdRoot } from "hamur/markdown"

const body: MdRoot = [
  "root",
  {},
  ["h2", { id: "intro" }, "Intro"],
  ["p", {}, "See ", ["a", { href: "/about" }, "Content about"], " and ", ["strong", {}, "bold"], "."],
  ["pre", { language: "ts", filename: "a.ts", highlights: [1, 3] }, ["code", {}, "let a = 1;"]],
]

export default component$(() => (
  <main>
    <h1>Content renderer</h1>
    <ContentRenderer value={body} />
    <Link to="/run-time-components">Run-time components</Link>
  </main>
))
