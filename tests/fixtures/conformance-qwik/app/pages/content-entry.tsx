import { component$ } from "@qwik.dev/core"
import { ContentRenderer } from "@hamur/content/qwik"
import type { MdRoot } from "hamur/markdown"

const body: MdRoot = [
  "root",
  {},
  ["h2", { id: "intro" }, "Intro"],
  ["p", {}, "See ", ["a", { href: "/about" }, "Content about"], " and ", ["strong", {}, "bold"], "."],
  ["pre", { language: "ts", filename: "a.ts", highlights: [1, 3] }, ["code", {}, "let a = 1;"]],
]
const entry = { collection: "notes", id: "intro", body } as never

export default component$(() => (
  <main>
    <h1>Content entry</h1>
    <ContentRenderer value={entry} />
  </main>
))
