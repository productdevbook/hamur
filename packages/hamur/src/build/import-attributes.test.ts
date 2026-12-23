import { expect, test } from "bun:test"
import { importUses } from "./import-attributes.ts"

test("an import after a string that ends in the word import is a use", () => {
  const source = `import a from "./a.svg"
show("An import", import("./b.svg", { with: { type: "text" } }), "from", import("./c.svg"))
`
  expect([...importUses(source, "page.ts")]).toEqual([
    ["./a.svg", [{ type: "file", line: 1, column: 1 }]],
    ["./b.svg", [{ type: "text", line: 2, column: 19 }]],
    ["./c.svg", [{ type: "file", line: 2, column: 74 }]],
  ])
})
