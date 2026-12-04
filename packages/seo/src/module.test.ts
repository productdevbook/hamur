import { expect, test } from "bun:test"
import module from "./index.ts"

test("the module is named seo", () => {
  expect(module.meta).toEqual({ name: "seo", configKey: "seo" })
})
