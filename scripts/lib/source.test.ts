import { expect, test } from "bun:test"
import { jsdocBlocks } from "./source.ts"

test("a /** inside a string or a template is no block", () => {
  const text = 'const a = "/** no */"\nconst b = `/** no */`\n/** yes */\nexport const c = 1\n'
  expect(jsdocBlocks(text, false)).toEqual([{ index: text.indexOf("/** yes"), text: "/** yes */" }])
})

test("a /** after a regular expression that holds a quote is a block", () => {
  const text = "const r = /'/\n/** yes */\nexport const c = 1\n"
  expect(jsdocBlocks(text, false)).toEqual([{ index: text.indexOf("/** yes"), text: "/** yes */" }])
})
