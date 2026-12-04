import { expect, test } from "bun:test"
import * as core from "./index.ts"

test("the core entry is an ES module namespace", () => {
  expect(Object.prototype.toString.call(core)).toBe("[object Module]")
})
