import { expect, test } from "bun:test"
import module from "./index.ts"

test("the module is named content", () => {
  expect(module.meta).toEqual({
    name: "content",
    configKey: "content",
    hooks: ["content:file:beforeParse", "content:file:afterParse"],
  })
})
