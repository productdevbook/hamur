import { expect, test } from "bun:test"
import module from "./index.ts"

test("the module is named polar", () => {
  expect(module.meta).toEqual({ name: "polar" })
})
