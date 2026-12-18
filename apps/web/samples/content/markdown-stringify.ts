import { stringifyMarkdown } from "hamur/markdown"
import type { MdRoot } from "hamur/markdown"

const ast: MdRoot = [
  "root",
  {},
  ["h1", { id: "hello" }, "Hello"],
  ["p", {}, "A ", ["strong", {}, "bold"], " word and a ", ["badge", { color: "green" }, "New"], "."],
]

export const markdown = stringifyMarkdown(ast, { frontmatter: { title: "Hello" } })
