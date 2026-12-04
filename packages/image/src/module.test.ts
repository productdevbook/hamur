import { expect, test } from "bun:test"
import module from "./index.ts"

test("the module is named image", () => {
  expect(module.meta).toEqual({ name: "image", configKey: "image" })
})
