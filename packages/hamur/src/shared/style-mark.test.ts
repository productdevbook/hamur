import { expect, test } from "bun:test"
import { markedStyles, styleMark } from "./style-mark.ts"

test("a style mark is one rule that gives its id back, whatever the id holds", () => {
  expect(styleMark("a.css")).toBe("#hamur-style-612e637373{order:0}")
  const ids = ["/app/styles/page.css", "#hamur/theme", 'C:\\süß "x"\\a.css', "style:/app/Card.vue.0.css"]
  expect(markedStyles(ids.map(styleMark).join("\n"))).toEqual(ids)
  expect(markedStyles("/* app/a.css */\n.a { color: red }")).toEqual([])
})
