import { expect, test } from "bun:test"
import module from "./index.ts"

test("the module is named og-image", () => {
  expect(module.meta).toEqual({ name: "og-image" })
})
